---
title: DeepSeek Sparse Attention detail analysis
date: 2026-01-05
lang: en
categories:
  - Technology
  - Machine Learning
tags:
  - Machine Learning
toc: true
---
# Computation flow for DeepSeek Sparse Attention
This document outlines the computation flow for the **Multi-Head Latent Attention (MLA)** layer with **DeepSeek Sparse Attention (DSA)** integration.

MLA differs from standard Multi-Head Attention (MHA) by compressing Key-Value (KV) heads into a low-rank latent vector to significantly reduce KV cache memory usage. DSA further optimizes the layer by using a lightweight "Lightning Indexer" to select only the most relevant tokens for attention, converting the computational complexity from $O(L^2)$ to $O(L \cdot K)$.

![Computation flow of DeepSeek Sparse Attention](/images/DSA_page-0001.jpg)

### Notation & Hyperparameters
Based on `ModelArgs` and `config.json` of DeepSeekV3.2:

* **$B$**: Batch Size (`bsz`)

* **$L$**: Sequence Length (`seqlen`)

* **$D$**: Model Dimension (`dim` = 2048)

* **$H$**: Number of Heads (`n_heads` = 128)

* **$R_Q$**: Query LoRA Rank (`q_lora_rank` = 1536)

* **$R_{KV}$**: KV LoRA Rank (`kv_lora_rank` = 512)

* **$D_{nope}$**: Head Dim without Positional Embeddings (`qk_nope_head_dim` = 128)

* **$D_{rope}$**: Head Dim with RoPE (`qk_rope_head_dim` = 64)

* **$D_V$**: Value Head Dim (`v_head_dim` = 128)

* **$D_I$**: Indexer Head Dim (`index_head_dim` = 128)

* **$H_I$**: Indexer Heads (`index_n_heads` = 64)

* **$K$**: Top-K Selected Tokens (`index_topk` = 2048)

---

### Phase 1: Projection & Compression (Common)

This phase generates the "Compressed" Latent Vectors for Queries and Keys.

**1. Query Compression**

* **Input:** `x` $(B, L, D)$

* **Operation:** Linear projection (`wq_a`) $\rightarrow$ RMSNorm (`q_norm`).

* **Output:** `qr` (Latent Query)

    * Shape: $(B, L, R_Q)$

    * *Optimization:* `qr` is reused by the Indexer, avoiding redundant projections.

**2. Query Decompression & Split**

* **Operation:** Linear projection (`wq_b`) to generate full heads.

* **Output:** `q` reshaped to $(B, L, H, D_{nope} + D_{rope})$.

* **Split:** `q` $\rightarrow$ Content `q_nope` $(D_{nope})$ + Position `q_pe` $(D_{rope})$.

**3. Apply RoPE to Query**
* **Operation:** `apply_rotary_emb(q_pe, freqs_cis)`

* **Output:** `q_pe` $(B, L, H, D_{rope})$

**4. Key-Value Compression (Latent KV)**

* **Input:** `x`

* **Operation:** Linear projection (`wkv_a`) $\rightarrow$ Split $\rightarrow$ RMSNorm (`kv_norm`).

* **Split:** Output $\rightarrow$ Latent `kv` $(R_{KV})$ + Position `k_pe` $(D_{rope})$.

* *Note: In MLA, $k_{pe}$ is shared across all heads (Broadcasting).*

**5. Cache Storage**

* **Operation:** Quantize `kv` to FP8 and store in `kv_cache`. Store `k_pe` in `pe_cache`.

---

### Phase 2: Lightning Indexer Forward Pass

The Indexer runs in parallel to the main attention setup. Its goal is to produce a list of indices (`topk_indices`) that the main attention should focus on.

**1. Indexer Query Generation**

* **Input:** `qr` (Reused from Phase 1)

* **Operation:** Linear projection (`wq_b` of Indexer).

* **Split:** `q_idx` $\rightarrow$ `q_idx_pe` (RoPE) + `q_idx_nope`.

* **RoPE:** Apply rotary embeddings to `q_idx_pe` (Non-interleaved).

**2. Indexer Key Generation**

* **Input:** `x` (Raw Input)

* **Operation:** Linear projection (`wk`) $\rightarrow$ LayerNorm.

* **Split:** `k_idx` $\rightarrow$ `k_idx_pe` (RoPE) + `k_idx_nope`.

* **RoPE:** Apply rotary embeddings.

**3. Hadamard Transform & Quantization (The FP8 Trick)**

* **Problem:** FP8 quantization suffers if activation outliers exist.

* **Solution:** Apply Hadamard Transform (`rotate_activation`) to both $Q$ and $K$. This mathematically "spreads" energy across dimensions, making the distribution Gaussian-like and friendly for quantization.

* **Quantization:** `act_quant` converts tensors to `torch.float8_e4m3fn`.

* **Caching:** The Indexer stores its own lightweight FP8 `k_cache`.

**4. Scoring & Selection**

* **Operation:** FP8 Matrix Multiply (`fp8_index`).

    * Score = $Q_{idx} \cdot K_{idx}^T$

* **Selection:** Select top $K$ values per query.

* **Output:** `topk_indices`

    * Shape: $(B, L, K)$ (Prefill) or $(B, 1, K)$ (Decode).

---

### Phase 3: Attention Computation (Sparse)

DSA changes the complexity of this phase. In the reference Python code, this is simulated via masking. In the actual CUDA kernel, this is implemented via **Gather/Block-Sparse Loading**.

#### Branch A: Prefill (Mask is not None)

1.  **Reconstruct Full Heads:** Project Latent `kv` $\rightarrow$ `k_nope`, `v`.

2.  **Assemble Full Key:** Concatenate `k_nope` + `k_pe`.

3.  **Compute Scores (Sparse Concept):**

    * *Conceptually:* $Q \cdot K^T$ is only computed for indices in `topk_indices`.

    * *Python Simulation:* Compute full $Q \cdot K^T$, then set non-selected indices to $-\infty$.

4.  **Output Computation:** $\text{Softmax}(\text{scores}) \cdot V$.

#### Branch B: Decoding (Mask is None)

*Uses Matrix Absorption + Sparse Selection.*

1.  **Absorb Key Projection:**

    * Multiply `q_nope` by $W_{UK}$ (Key Up-Projection Weights).

    * Result: `q_nope_absorbed` $(B, 1, H, R_{KV})$.

2.  **Compute Scores (Decoupled & Sparse):**

    * **Gather Step (CUDA):** Load only the `kv_cache` and `pe_cache` vectors corresponding to `topk_indices`.

    * **Compute:**

        * Content: `q_nope_absorbed` $\cdot$ `gathered_kv`.

        * Position: `q_pe` $\cdot$ `gathered_pe`.

    * **Result:** Scores only for $K$ tokens.

3.  **Compute Context (Latent):**

    * $\text{Softmax}(\text{sparse\_scores}) \cdot \text{gathered\_kv}$.

    * Output: `context_latent` $(B, H, 1, R_{KV})$.

4.  **Absorb Value Projection:**

    * Project `context_latent` using Value weights ($W_{UV}$) to get final heads $(D_V)$.

---

### Design Rationale & Scalability Analysis

The architecture solves two distinct bottlenecks: **Memory** and **Compute**.

#### 1. Why this Design?

*   **MLA (Memory):** Standard LLMs (Llama-3) require massive VRAM for the KV cache ($2 \cdot L \cdot H \cdot D_{head}$). By compressing the KV heads into a single latent vector $c_{KV}$ ($R_{KV} = 512$), MLA reduces cache size by **~93%** (vs 128 heads $\times$ 128 dim).

*   **Decoupled RoPE:** Matrix absorption (merging $Q$ and $W_{UK}$) is required for MLA efficiency during decoding. However, RoPE is a rotation matrix $R(t)$ that changes with time. Since $R(t)$ cannot commute through the static $W_{UK}$, position must be handled by a separate, uncompressed (but small) vector.

*   **DSA (Compute):** Even with infinite memory, processing 128k tokens requires significant FLOPs. The Indexer acts as a low-cost filter, ensuring the heavy MLA layers only process the most semantically relevant tokens.

---

# Scalability: FLOPs Counting


### 1. Model Parameters (Reference)

*   $D$ (Hidden Dim): 2,048

*   $R_Q$ (Query Rank): 1,536

*   $R_{KV}$ (KV Rank): 512

*   $H$ (MLA Heads): 128

*   $D_{head}$ (Head Dim): 192

*   $H_I$ (Indexer Heads): 64

*   $D_I$ (Indexer Head Dim): 128

---

### 2. Prefill Phase: Total FLOPs Analysis

In prefill, we process $L$ tokens. Total FLOPs = **Projections** + **Attention Compute**.

#### A. Projections (Mapping to Latent/Full Space)

These are $O(L \cdot D^2)$ operations. Note that $Q$ and $KV$ are handled differently in MLA.

| Component | Operation | Formula ($2 \cdot M \cdot N \cdot K$) | FLOPs (per token) |
| :--- | :--- | :--- | :--- |
| **Shared Q-Down** | $x \rightarrow qr$ | $2 \cdot D \cdot R_Q$ | $2 \cdot 2048 \cdot 1536 \approx 6.29M$ |
| **MLA Q-Up** | $qr \rightarrow q$ | $2 \cdot R_Q \cdot (H \cdot D_{head})$ | $2 \cdot 1536 \cdot 24576 \approx 75.50M$ |
| **MLA KV-Down** | $x \rightarrow kv$ | $2 \cdot D \cdot (R_{KV} + D_{rope})$ | $2 \cdot 2048 \cdot 576 \approx 2.36M$ |
| **MLA KV-Up** | $kv \rightarrow k_{nope}, v$ | $2 \cdot R_{KV} \cdot (H \cdot (D_{nope} + D_V))$ | $2 \cdot 512 \cdot 32768 \approx 33.55M$ |
| **Indexer Q-Up** | $qr \rightarrow q_{idx}$ | $2 \cdot R_Q \cdot (H_I \cdot D_I)$ | $2 \cdot 1536 \cdot 8192 \approx 25.17M$ |
| **Indexer K-Proj** | $x \rightarrow k_{idx}$ | $2 \cdot D \cdot (H_I \cdot D_I)$ | $2 \cdot 2048 \cdot 8192 \approx 33.55M$ |

**Total Projection FLOPs (Prefill):** $\approx 176.42M \cdot L$

#### B. Attention Compute (Scoring & Aggregation)
| Component | Formula | Complexity |
| :--- | :--- | :--- |
| **Lightning Indexer** | $2 \cdot L^2 \cdot H_I \cdot D_I$ | $O(L^2)$ |
| **DSA Core Attention** | $4 \cdot L \cdot K \cdot H \cdot D_{head}$ | $O(L \cdot K)$ |

**Prefill Summary:**
$$\text{Total FLOPs} = L \cdot \underbrace{(176.42M)}_{\text{Projections}} + \underbrace{2 \cdot L^2 \cdot H_I \cdot D_I}_{\text{Indexer Scan}} + \underbrace{4 \cdot L \cdot K \cdot H \cdot D_{head}}_{\text{Sparse Attention}}$$

---

### 3. Decoding Phase: Total FLOPs Analysis
In decoding, we generate 1 token against $L$ cached tokens.

#### A. Projections (The "Absorption" Advantage)
In decoding, the core MLA trick is **Matrix Absorption**. We do not project $KV$ into full heads. We only project the Query.

| Component | Operation | Formula | FLOPs (1 token) |
| :--- | :--- | :--- | :--- |
| **Shared Q-Down** | $x \rightarrow qr$ | $2 \cdot D \cdot R_Q$ | $6.29M$ |
| **MLA Q-Absorb** | $qr \rightarrow q_{abs}$ | $2 \cdot R_Q \cdot (H \cdot R_{KV})$ | $2 \cdot 1536 \cdot (128 \cdot 512) \approx 201.33M$ |
| **Indexer Q-Up** | $qr \rightarrow q_{idx}$ | $2 \cdot R_Q \cdot (H_I \cdot D_I)$ | $25.17M$ |

**Total Projection FLOPs (Decoding):** $\approx 232.79M$ (Constant per token)

#### B. Attention Compute (Scanning Cache)
This is where DSA separates itself from Dense models as $L$ grows.

| Component | Formula | Complexity |
| :--- | :--- | :--- |
| **Lightning Indexer** | $2 \cdot 1 \cdot L \cdot H_I \cdot D_I$ | $O(L)$ |
| **DSA Core Attention** | $4 \cdot 1 \cdot K \cdot H \cdot R_{KV}$ | $O(K)$ |

**Decoding Summary:**
$$\text{Total FLOPs} = \underbrace{232.79M}_{\text{Projections}} + \underbrace{L \cdot (2 \cdot H_I \cdot D_I)}_{\text{Indexer History Scan}} + \underbrace{K \cdot (4 \cdot H \cdot R_{KV})}_{\text{Sparse Execution}}$$

---

### 4. Proof of Scalability Efficiency

Let's look at the **Slope ($O(L)$ component)** of generating one token when context length $L = 100,000$.

1.  **Dense Attention Baseline:**

    The GPU must scan the entire KV cache for every token.

    *   Formula: $L \cdot (4 \cdot H \cdot R_{KV})$

    *   Calculation: $100,000 \cdot (4 \cdot 128 \cdot 512) = \mathbf{26.2 \text{ Billion FLOPs}}$

2.  **DSA (Sparse) Attention:**

    The GPU scans history with the Indexer, but executes attention only on $K$.

    *   Formula: $L \cdot (2 \cdot H_I \cdot D_I) + K \cdot (4 \cdot H \cdot R_{KV})$

    *   Calculation: $100,000 \cdot (2 \cdot 64 \cdot 128) + 2048 \cdot (4 \cdot 128 \cdot 512)$

    *   Calculation: $1.6 \text{ Billion} + 0.5 \text{ Billion} = \mathbf{2.1 \text{ Billion FLOPs}}$

**Conclusion:**

By including projections, we see that DSA doesn't just reduce the Attention FLOPs; it changes the scaling profile of the model. 

*   **Without DSA**, the $O(L)$ scanning cost is the dominant factor in long-context latency.

*   **With DSA**, the $O(L)$ component is reduced by a factor of **16x** ($H_I D_I$ vs $2 H R_{KV}$), effectively "hiding" the cost of long-context history behind the constant-time projections and sparse execution.


===
# Detail proof for FLOPs counting

### Proof: Prefill Phase (Complexity $L^2$ vs $L \cdot K$)

In the prefill phase, we compute causal attention for the entire sequence. $Q, K, V$ all have length $L$.

#### A. Lightning Indexer (Score Only)

The indexer computes relevance scores. There is no Value ($V$) projection or output aggregation step for the indexer itself.

*   **Input:** $Q_{idx} \in [L, H_I, D_I]$, $K_{idx} \in [L, H_I, D_I]$.

*   **Operation:** For each head, compute $S = Q K^T$.

*   **Dimensions:** $[L, D_I] \times [D_I, L] \rightarrow [L, L]$.

*   **Derivation:**

    $$ \text{FLOPs} = H_I \times (2 \cdot L \cdot L \cdot D_I) $$
    $$ \text{Total} = 2 \cdot L^2 \cdot H_I \cdot D_I $$

*   **Status:** **Proven.**

#### B. Dense Attention (Baseline)

Standard attention consists of two large GEMMs: Scoring ($QK^T$) and Aggregation ($SV$).

1.  **Scoring ($QK^T$):**

    *   $Q, K \in [L, H, D_{head}]$.

    *   $\text{FLOPs}_{score} = H \times (2 \cdot L \cdot L \cdot D_{head})$.

2.  **Aggregation ($SV$):**

    *   $S \in [L, H, L]$, $V \in [L, H, D_V]$.

    *   $\text{FLOPs}_{agg} = H \times (2 \cdot L \cdot D_V \cdot L)$.

3.  **Total:**

    $$ \text{Total} = 2 L^2 H (D_{head} + D_V) = 4L^2 H D_{head} $$


#### C. DSA Attention (Sparse)

DSA restricts the sequence length dimension of $K$ and $V$ to the top-$k$ indices.

1.  **Scoring ($QK^T$):**

    *   $Q \in [L, H, D_{head}]$.

    *   $K_{sparse} \in [L, H, K, D_{head}]$ (Conceptually, each query sees $K$ keys).

    *   Operation: For each query token $i$ (of $L$), dot product with $K$ keys.

    *   $\text{FLOPs}_{score} = H \cdot L \cdot (2 \cdot K \cdot D_{head})$.

2.  **Aggregation ($SV$):**

    *   $S_{sparse} \in [L, H, K]$.

    *   $V_{sparse} \in [L, H, K, D_V]$.

    *   Operation: Weighted sum of $K$ value vectors.

    *   $\text{FLOPs}_{agg} = H \cdot L \cdot (2 \cdot K \cdot D_V)$.

3.  **Total:**

    $$ \text{Total} = 2 \cdot L \cdot K \cdot H \cdot (D_{head} + D_V) = 4L^2HD_{head}$$

---

### Proof: Decoding Phase (Complexity $L$ vs $K$)

In decoding, we have 1 query token $(Q)$ against a cache of $L$ tokens ($K, V$).

#### A. Dense MLA Decoding (The Baseline)

MLA uses **Matrix Absorption** to reduce compute. The standard MHA heads are not materialized. Instead, the "Latent Vector" $c_{KV}$ (rank $R_{KV}$) is used directly.

1.  **Projection Absorption (Constant Cost):**

    *   Absorb $W_{UK}$ into $q_{nope}$: $1 \times H \times D_{nope} \to 1 \times H \times R_{KV}$.

    *   Cost is independent of $L$. Ignored for scaling proof.

2.  **Scoring Scan ($Q \cdot c_{KV}^T$):**

    *   Query $q_{abs} \in [1, H, R_{KV}]$.

    *   Key Cache $c_{KV} \in [L, R_{KV}]$ (Shared across heads).

    *   Op: $S = q_{abs} \times c_{KV}^T$.

    *   Dimensions: $[H, R_{KV}] \times [R_{KV}, L] \rightarrow [H, L]$.

    *   $\text{FLOPs}_{score} = 2 \cdot L \cdot H \cdot R_{KV}$.

    *   *(Note: There is also a RoPE component $2 \cdot L \cdot H \cdot D_{rope}$, but $R_{KV} \gg D_{rope}$)*.

3.  **Aggregation Scan ($S \cdot c_{KV}$):**

    *   In MLA, we compute weighted sum of the *Latent Vector* $c_{KV}$, not a separate Value head.

    *   Op: $O = S \times c_{KV}$.

    *   Dimensions: $[H, L] \times [L, R_{KV}] \rightarrow [H, R_{KV}]$.

    *   $\text{FLOPs}_{agg} = 2 \cdot L \cdot H \cdot R_{KV}$.

4.  **Total:**

    $$ \text{Total} = 4 \cdot L \cdot H \cdot R_{KV} $$

#### B. Lightning Indexer Decoding

The indexer must scan all cached keys to find the top-$k$.

*   **Input:** $Q_{idx} \in [1, H_I, D_I]$, $K_{cache} \in [L, H_I, D_I]$.

*   **Operation:** $S = Q K^T$.

*   **Dimensions:** $[H_I, D_I] \times [D_I, L] \rightarrow [H_I, L]$.

*   **Total:**

    $$ \text{Total} = 2 \cdot L \cdot H_I \cdot D_I $$

#### C. DSA MLA Decoding

DSA uses the indices found by the indexer to load only $K$ elements from the cache.

*   **Logic:** Replace $L$ with $K$ in the Dense MLA formula.

*   **Total:**

    $$ \text{Total} = 4 \cdot K \cdot H \cdot R_{KV} $$

---
# References

