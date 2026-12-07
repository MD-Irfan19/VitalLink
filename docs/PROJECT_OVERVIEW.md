# Project Overview: Inter-Hospital Blood Inventory Sharing

**Title:** *A Game-Theoretic and Combinatorial Optimization Framework for Strategic Inter-Hospital Blood Inventory Sharing Under Demand Uncertainty*

**Status:** Mathematical formulation (frozen candidate). Includes all review corrections.
**Domains:** Logic and Combinatorics + Game Theory
**Data:** Synthetic only. No patient records. No clinical claims.

> **One-line pitch:** Sharing blood saves patients, but each hospital is tempted to keep its stock and free-ride on the others. We model that conflict, measure how much it costs, and test what fixes it.

---

## Contents

1. [Exact problem statement](#1-exact-problem-statement)
2. [Research questions and hypotheses](#2-research-questions-and-hypotheses)
3. [Project objectives](#3-project-objectives)
4. [Scope and boundaries](#4-scope-and-boundaries)
5. [System architecture and timing](#5-system-architecture-and-timing)
6. [Notation](#6-notation)
7. [Mathematical models](#7-mathematical-models)
8. [Mechanisms compared](#8-mechanisms-compared)
9. [Metrics](#9-metrics)
10. [Experimental design](#10-experimental-design)
11. [Worked example (mechanics only)](#11-worked-example-mechanics-only)
12. [Manual verification checklist](#12-manual-verification-checklist)
13. [Frozen decisions](#13-frozen-decisions)
14. [Corrections log](#14-corrections-log)
15. [Risks and fallbacks](#15-risks-and-fallbacks)
16. [Course concept mapping](#16-course-concept-mapping)

---

## 1. Exact problem statement

### 1.1 The real-world conflict

Hospitals manage blood inventory independently. At any moment, some hospitals are short of a blood group while others hold surplus. Sharing could reduce total shortage, but sharing is not automatic:

1. **Compatibility:** blood cannot be given to just anyone. ABO/Rh rules restrict who can receive what.
2. **Cost:** transfers cost money, and using a flexible type (like O−) for a patient who did not need it wastes a scarce resource.
3. **Self-interest:** a hospital that gives away stock is more exposed to its own future demand. A hospital that only receives never pays that price.
4. **Uncertainty:** nobody knows tomorrow's demand today.

A central planner can compute an efficient allocation. But hospitals are independent decision-makers, and a plan they have no incentive to follow is not a plan.

### 1.2 Formal problem

**Given:**
- a set of hospitals $H$ ($3 \le n \le 5$),
- eight PRBC blood groups $\mathcal{G}$,
- inventories $I_{ig}$, protected reserves $M_{ig}$, transport costs $c_{ij}$, substitution penalties $p_{gr}$,
- a finite set of demand scenarios $\Omega$ with probabilities $P(\omega)$,

**determine:**
1. which donor-recipient pairs are valid (predicate logic),
2. the minimum-cost allocation for any given set of sharing commitments (min-cost flow),
3. the pure-strategy Nash equilibria of the hospital sharing game under different access rules (game theory),
4. how far those equilibria fall short of the social optimum (Price of Anarchy and Price of Stability),
5. whether repeated interaction can sustain cooperation, and for which discount factors (repeated games).

### 1.3 The one idea that ties it together

> **Hospitals decide what they are willing to offer. The optimizer decides what actually moves.**

Game theory chooses the offer levels. Min-cost flow clears the market under those offers. Logic guarantees every transfer is compatible.

---

## 2. Research questions and hypotheses

| # | Research question |
|---|---|
| RQ1 | Under open access (anyone can receive), does hospital sharing collapse into a Prisoner's Dilemma? |
| RQ2 | Does a reciprocity rule (you receive only as much as you commit to offer) restore sharing at equilibrium? |
| RQ3 | How large are the Price of Anarchy and Price of Stability? |
| RQ4 | What discount factor $\delta$ makes cooperation sustainable under repeated interaction? |
| RQ5 | How sensitive are the results to reserves, cost sharing, transport cost and demand volatility? |

**Hypotheses to test (not assumed):**
- H1: Under open access, retaining is a best response for every hospital and (Retain, …, Retain) is a Nash equilibrium.
- H2: Reciprocity moves at least one equilibrium toward higher sharing.
- H3: Equilibria can be worse than the social optimum, but not always.

Identifying when cooperation fails is a valid result in itself.

---

## 3. Project objectives

1. **Model compatibility with predicate logic.** Represent blood groups as antigen sets, derive compatibility as a subset predicate, and prove its key properties.
2. **Formulate the allocation problem.** Represent hospitals, groups, stock, demand and transfers as a flow network with explicit reserve, export and inflow rules.
3. **Optimize allocation.** Solve a minimum-cost flow that minimizes shortage first, then transport and substitution cost.
4. **Build the strategic sharing game.** Hospitals are players choosing how much surplus to offer. Utilities include a real incentive to retain (future exposure).
5. **Analyse equilibria.** Enumerate all strategy profiles, find pure Nash equilibria, and handle the no-pure-equilibrium case.
6. **Test cooperation mechanisms.** Compare open access, reciprocity, and repeated play.
7. **Compare three worlds.** No sharing, strategic sharing, centralized sharing, under multiple demand scenarios.
8. **Measure performance.** Demand fulfillment, unmet demand, costs, retained stock, cooperation efficiency, PoA and PoS.

---

## 4. Scope and boundaries

### In scope
- 3 core hospitals (up to 5 for stress tests).
- 8 ABO/Rh groups, PRBC only.
- Synthetic inventory, demand, reserves and distances.
- Three sharing levels per hospital: $a_i \in \{0, 0.5, 1\}$.
- Min-cost flow allocation.
- Exhaustive pure-strategy Nash enumeration.
- Indefinitely repeated game analysis.
- Scenario-based and Monte Carlo demand uncertainty.

### Do NOT implement (out of scope for this version)
- Real patient data or hospital data.
- Clinical transfusion approval, antibody screening, crossmatching.
- Platelets, plasma or any non-PRBC component.
- Blood expiry and inventory aging.
- Bayesian games or incomplete-information equilibria.
- Machine-learning demand forecasting.
- Mixed-strategy equilibria, **unless** no pure equilibrium exists (see [Risks](#15-risks-and-fallbacks)).
- Multi-period optimization beyond the one-step future-exposure term.

### Clinical boundary
This is a simplified ABO/Rh eligibility model, **not** a transfusion authorization system. Real transfusions require antibody screening, crossmatching, and blood-bank verification.

---

## 5. System architecture and timing

### 5.1 End-to-end pipeline

```mermaid
flowchart TD
  A["Inputs: hospitals, inventory, reserves, costs, demand scenarios"] --> B["Model 1: predicate logic builds the compatibility relation"]
  B --> C["Hospitals choose sharing strategies a (ex ante)"]
  C --> D["Demand scenario omega is revealed"]
  D --> E["Local-first step: own stock serves own identical-group demand"]
  E --> F["Model 2: min-cost flow clears the network under caps set by a"]
  F --> G["Costs, leftover stock and future exposure give each hospital a utility"]
  G --> H["Model 3: enumerate all profiles and find Nash equilibria"]
  H --> I["Model 4: repeated-game cooperation threshold"]
  H --> J["Model 5: compare mechanisms, PoA, PoS"]
```

### 5.2 Timing (this fixes the information structure)

```mermaid
sequenceDiagram
  autonumber
  participant H as Hospitals
  participant W as Nature
  participant L as Local-first step
  participant F as Flow clearing
  H->>H: Choose a_i from 0, 0.5, 1 simultaneously (before demand is known)
  W->>H: Demand scenario omega is revealed
  H->>L: Own stock serves own identical-group demand first
  L->>F: Residual stock and residual demand
  F->>F: Min-cost flow under export caps and inflow caps
  F->>H: Transfers, shortages, leftover stock
  H->>H: Compute costs, future exposure and utility
```

**Why timing matters:** strategies are chosen *before* $\omega$ is known, so hospitals evaluate **expected** utility. Sharing then works like insurance: you commit today, and you may need coverage tomorrow.

### 5.3 Flow network (for one generic blood group pair)

```mermaid
flowchart LR
  subgraph Hi["Hospital i"]
    Sig["S_ig: supply = residual stock"]
    Xig["X_ig: export hub, cap E_ig"]
    Dir["Dem_ir: residual demand"]
  end
  subgraph Hj["Hospital j"]
    Tjr["T_jr: inflow gate, cap V_jr"]
    Djr["Dem_jr: residual demand"]
  end
  Sig -- "y_igr, cost lambda_p * p_gr" --> Dir
  Sig -- "exports, total at most E_ig" --> Xig
  Xig -- "x_ijgr, cost lambda_t * c_ij + lambda_p * p_gr" --> Tjr
  Tjr -- "at most V_jr" --> Djr
  Z["Z: dummy shortage source"] -- "s_ir, cost lambda_s" --> Dir
  Z -- "s_jr, cost lambda_s" --> Djr
  Sig -- "unused stock, cost 0" --> W["W: dummy retained sink"]
```

Arcs exist **only** between compatible (donor group, recipient group) pairs. Supply at $Z$ equals total residual demand and demand at $W$ equals total residual stock, so the network is balanced. An extra arc $Z \to W$ with zero cost and unlimited capacity absorbs the slack.

### 5.4 Cooperation threshold under repeated play

```mermaid
stateDiagram-v2
  [*] --> Cooperate
  Cooperate --> Cooperate: everyone plays the target sharing profile
  Cooperate --> Punish: any hospital deviates
  Punish --> Punish: everyone plays the stage Nash equilibrium forever
```

---

## 6. Notation

Every symbol has one meaning. This removes the clashes from earlier drafts.

| Symbol | Meaning |
|---|---|
| $H$, $i, j$ | Set of hospitals, hospital indices |
| $\mathcal{G}$ | Set of 8 blood groups |
| $g$ | Donor blood group |
| $r$ | Recipient blood group |
| $\mathrm{Ant}(g)$ | Antigen set of group $g$, a subset of $\{A, B, \mathrm{RhD}\}$ |
| $n(S)$ | Number of antigens in set $S$ |
| $\mathrm{Compat}(g,r)$ | Compatibility predicate |
| $I_{ig}$ | Initial inventory of group $g$ at hospital $i$ |
| $M_{ig}$ | Protected reserve of group $g$ at hospital $i$ |
| $q^{\omega}_{ir}$ | Demand for recipient group $r$ at hospital $i$ in scenario $\omega$ |
| $\Omega$, $P(\omega)$ | Demand scenarios and their probabilities |
| $c_{ij}$ | Transport cost per unit from $i$ to $j$ |
| $p_{gr}$ | Substitution penalty for giving donor group $g$ to recipient group $r$ |
| $a_i$ | Sharing level of hospital $i$, in $\{0, 0.5, 1\}$ |
| $\hat I_{ig}$, $\hat q_{ir}$ | Residual stock and residual demand after the local-first step |
| $E_{ig}(a_i)$ | Export cap |
| $V_{jr}(a_j)$ | Inflow cap (reciprocity rule) |
| $y_{igr}$ | Units of group $g$ used locally at $i$ for recipient group $r$ (substitution step) |
| $x_{ijgr}$ | Units of group $g$ moved from $i$ to $j$ for recipient group $r$ |
| $s_{ir}$ | Unmet demand |
| $L_{ig}$ | Leftover stock after clearing |
| $\lambda_s, \lambda_t, \lambda_p$ | System weights for shortage, transport, substitution |
| $\alpha_i, \beta_i, \gamma_i, \eta_i$ | Hospital $i$ weights for shortage, transport, substitution, future exposure |
| $\theta$ | Share of transport cost borne by the sender |
| $F_i$ | Future exposure (expected next-period unmet demand) |
| $u^{T}, u^{C}, u^{P}, u^{S}$ | Stage payoffs: temptation, cooperation, punishment, sucker |
| $\delta$ | Discount (or continuation) factor in the repeated game |

---

## 7. Mathematical models

### Model 1: Predicate logic for blood compatibility

**Universe of antigens:** $U = \{A, B, \mathrm{RhD}\}$.

| Blood group | $\mathrm{Ant}(g)$ | Number of antigens |
|---|---|---|
| O− | $\varnothing$ | 0 |
| O+ | $\{\mathrm{RhD}\}$ | 1 |
| A− | $\{A\}$ | 1 |
| A+ | $\{A, \mathrm{RhD}\}$ | 2 |
| B− | $\{B\}$ | 1 |
| B+ | $\{B, \mathrm{RhD}\}$ | 2 |
| AB− | $\{A, B\}$ | 2 |
| AB+ | $\{A, B, \mathrm{RhD}\}$ | 3 |

**Compatibility predicate:**

$$
\mathrm{Compat}(g, r) \;\iff\; \forall a\,\big[\, a \in \mathrm{Ant}(g) \Rightarrow a \in \mathrm{Ant}(r) \,\big] \;\iff\; \mathrm{Ant}(g) \subseteq \mathrm{Ant}(r)
$$

The 8×8 compatibility matrix is **derived** from this predicate, not typed in by hand. Compatible pairs form a partial order on the subsets of $U$:

```mermaid
flowchart BT
  Om["O-: no antigens"] --> Op["O+: RhD"]
  Om --> Am["A-: A"]
  Om --> Bm["B-: B"]
  Op --> Ap["A+: A, RhD"]
  Op --> Bp["B+: B, RhD"]
  Am --> Ap
  Am --> ABm["AB-: A, B"]
  Bm --> Bp
  Bm --> ABm
  Ap --> ABp["AB+: A, B, RhD"]
  Bp --> ABp
  ABm --> ABp
```

An arrow means "can donate to" (the diagram shows direct steps; compatibility is the transitive closure).

#### Theorems to prove in the report

| # | Statement | Proof idea |
|---|---|---|
| T1 | **Reflexive:** $\mathrm{Compat}(g,g)$ | $a \in S \Rightarrow a \in S$ is a tautology |
| T2 | **Transitive:** $\mathrm{Compat}(g,h) \wedge \mathrm{Compat}(h,r) \Rightarrow \mathrm{Compat}(g,r)$ | Take arbitrary $a \in \mathrm{Ant}(g)$. Universal instantiation and modus ponens give $a \in \mathrm{Ant}(h)$, then $a \in \mathrm{Ant}(r)$. Universal generalization finishes it |
| T3 | **Antisymmetric:** mutual compatibility implies the same group | Mutual subset gives equal antigen sets, and the table is injective |
| T4 | **O− is a universal donor** | $\mathrm{Ant}(\mathrm{O}^-) = \varnothing$, so the implication is vacuously true for every $r$ |
| T5 | **AB+ is a universal recipient** | $\mathrm{Ant}(r) = U \supseteq \mathrm{Ant}(g)$ for every $g$ |
| T6 | **Rh− patients never receive Rh+ units** | If $\mathrm{RhD} \in \mathrm{Ant}(g)$ and $\mathrm{Compat}(g,r)$, then $\mathrm{RhD} \in \mathrm{Ant}(r)$ by instantiation |
| T7 | **Exactly 27 compatible pairs** | A donor with $k$ antigens has $2^{3-k}$ supersets: $8 + 4 + 4 + 4 + 2 + 2 + 2 + 1 = 27$ |

T7 doubles as a unit test: the derived matrix must contain exactly 27 true entries.

**Substitution penalty (default, configurable):** for compatible $g \ne r$, $\mathrm{Ant}(g) \subsetneq \mathrm{Ant}(r)$, so

$$
p_{gr} = \kappa\,\big(n(\mathrm{Ant}(r)) - n(\mathrm{Ant}(g))\big) > 0, \qquad p_{gg} = 0, \qquad p_{gr} = \text{undefined (arc not created) if incompatible.}
$$

The more flexibility a donor unit loses, the bigger the penalty. Giving O− to an AB+ patient costs $3\kappa$. Giving O+ to an A+ patient costs $\kappa$.

---

### Model 2: Combinatorial optimization (min-cost flow)

Given strategies $a$ and a realized scenario $\omega$, clearing has **two steps**.

#### Step 0: Local-first rule

Every hospital first serves its own demand with identical-group stock:

$$
y^0_{ig} = \min\big(I_{ig},\, q^{\omega}_{ig}\big), \qquad \hat I_{ig} = I_{ig} - y^0_{ig}, \qquad \hat q_{ig} = q^{\omega}_{ig} - y^0_{ig}
$$

For each $(i,g)$, at most one of $\hat I_{ig}$ and $\hat q_{ig}$ is positive. **Own patients are never sacrificed for exports.**

#### Step 1: Caps set by strategies and access rule

**Export cap** (the reserve limits what you *give away*, never what you *use yourself*):

$$
E_{ig}(a_i) = \Big\lfloor a_i \cdot \max\big(0,\; \hat I_{ig} - M_{ig}\big) \Big\rfloor
$$

**Inflow cap** (the access rule):

$$
V_{jr}(a_j) =
\begin{cases}
\hat q_{jr} & \text{open access (M1)} \\[4pt]
\big\lfloor a_j \cdot \hat q_{jr} \big\rfloor & \text{reciprocity (M2)}
\end{cases}
$$

Floors keep every quantity an integer.

#### Step 2: The optimization

**Variables** (all non-negative integers): $y_{igr}$ (local substitution), $x_{ijgr}$ (transfers, $j \neq i$), $s_{ir}$ (unmet demand).

**Constraints:**

$$
\text{(C1) Stock:}\quad \sum_r y_{igr} + \sum_{j \ne i}\sum_r x_{ijgr} \;\le\; \hat I_{ig}
$$

$$
\text{(C2) Demand balance:}\quad \sum_g y_{igr} + \sum_{k \ne i}\sum_g x_{kigr} + s_{ir} \;=\; \hat q_{ir}
$$

$$
\text{(C3) Compatibility:}\quad y_{igr} = x_{ijgr} = 0 \;\text{ whenever }\; \mathrm{Compat}(g,r) = \text{False}
$$

$$
\text{(C4) Export cap:}\quad \sum_{j \ne i}\sum_r x_{ijgr} \;\le\; E_{ig}(a_i)
$$

$$
\text{(C5) Inflow cap:}\quad \sum_{k \ne j}\sum_g x_{kjgr} \;\le\; V_{jr}(a_j)
$$

**Costs:**

$$
TC = \sum_{i}\sum_{j \ne i}\sum_{g,r} c_{ij}\, x_{ijgr}, \qquad
SC = \sum_{i,g,r} p_{gr}\Big( y_{igr} + \sum_{j \ne i} x_{ijgr} \Big)
$$

Substitution is penalized on **local and transferred** units. Without the local term, the optimizer would burn O− on O+ patients for free.

**Objective:**

$$
\boxed{\;\min Z = \lambda_s \sum_{i,r} s_{ir} \;+\; \lambda_t\, TC \;+\; \lambda_p\, SC\;}
$$

**Shortage-first guarantee.** Choose integer weights with

$$
\lambda_s \;>\; \Big(\sum_{i,r} \hat q_{ir}\Big)\big(\lambda_t\, c_{\max} + \lambda_p\, p_{\max}\big)
$$

so that saving one patient always beats any possible cost saving. (Equivalent: solve lexicographically in two passes.)

**Why it is a min-cost flow:** the export hub $X_{ig}$ carries the cap in C4. The inflow gate $T_{jr}$ carries the cap in C5. Arc $X_{ig} \to T_{jr}$ knows $i, g, j, r$ simultaneously, so cost $\lambda_t c_{ij} + \lambda_p p_{gr}$ sits on it. With integer capacities and integer costs, an optimal flow is integral. Scale real-valued costs to integers before solving.

**Tie-breaking.** Several optimal flows can exist, and ties shift costs between hospitals. Add a tiny deterministic perturbation to each arc cost (for example, its arc index after scaling) so the solution is unique and reproducible.

#### Cost attribution (frozen)

Utilities are undefined until someone is assigned each cost:

| Cost | Who bears it |
|---|---|
| Unmet demand $s_{ir}$ | Hospital $i$ (its own patients) |
| Transport on a transfer $i \to j$ | Sender pays fraction $\theta$, receiver pays $1-\theta$ (baseline $\theta = 0.5$) |
| Substitution on a unit | The hospital that **owns** the unit (it loses the flexible stock) |

$$
TC_i = \theta \sum_{j \ne i}\sum_{g,r} c_{ij}\,x_{ijgr} \;+\; (1-\theta)\sum_{k \ne i}\sum_{g,r} c_{ki}\,x_{kigr}, \qquad
SC_i = \sum_{g,r} p_{gr}\Big( y_{igr} + \sum_{j \ne i} x_{ijgr} \Big)
$$

Because $\theta + (1-\theta) = 1$, $\sum_i TC_i = TC$ and $\sum_i SC_i = SC$.

---

### Model 3: Game theory for strategic sharing

**Players:** $N = H$. **Strategies:** $a_i \in \{0, 0.5, 1\}$, applied to all blood groups of hospital $i$.
**Profiles:** $3^n$ (27 for $n=3$, 243 for $n=5$). Exhaustive enumeration is cheap.

#### Why would a hospital ever retain? (future exposure)

Within one period, local-first plus the reserve already protect your own patients today. So today's costs alone would give a hospital only a *cost* reason to retain. The real reason is **tomorrow**: stock you give away is stock you do not have next period.

Leftover stock after clearing:

$$
L_{ig} = \hat I_{ig} - \sum_r y_{igr} - \sum_{j \ne i}\sum_r x_{ijgr} + \rho_{ig}
$$

where $\rho_{ig}$ is a fixed replenishment (default 0). Future exposure is the expected next-period unmet demand if hospital $i$ must serve its own patients from $L_i$ alone:

$$
F_i(L_i) = \sum_{\omega' \in \Omega} P(\omega')\; \mathrm{unmet}_i\big(L_i,\, \omega'\big)
$$

$\mathrm{unmet}_i$ is a small local compatibility-matching problem, with no sharing in period 2. $F_i$ is non-increasing in stock. Giving units away raises it. **This is what makes retaining attractive.**

#### Utility

$$
C_i(a,\omega) = \alpha_i \sum_r s_{ir} + \beta_i\, TC_i + \gamma_i\, SC_i + \eta_i\, F_i(L_i), \qquad
\boxed{\,U_i(a,\omega) = -C_i(a,\omega)\,}
$$

**No artificial reward for sharing.** A hospital shares only if sharing pays under its own utility.

#### Expected utility

$$
EU_i(a) = \sum_{\omega \in \Omega} P(\omega)\, U_i(a, \omega)
$$

#### Nash equilibrium

$$
\boxed{\,EU_i(a_i^*, a_{-i}^*) \;\ge\; EU_i(a_i, a_{-i}^*) \quad \text{for all } i \text{ and all } a_i \in \{0, 0.5, 1\}\,}
$$

**Algorithm:**
1. For every profile $a$, run the clearing for every scenario and compute $EU_i(a)$ for all $i$.
2. For each hospital and each opponent profile, record the best responses.
3. A profile is a pure Nash equilibrium if every hospital plays a best response.
4. Report *all* equilibria. Flag **strict** equilibria (every hospital strictly prefers its action) separately from **weak** ones (ties).

**Access rules (the key design choice):**

| Rule | Meaning | Expected behaviour |
|---|---|---|
| **M1 Open access** | A hospital that offers nothing can still receive | Free-riding is possible. Retaining should dominate (hypothesis H1) |
| **M2 Reciprocity** | Your inflow cap scales with your commitment $a_j$ | Sharing becomes the price of access. Tests whether cooperation can be an equilibrium (H2) |

Under M2 the commitment is made **ex ante**, while shortage is realized **ex post**. A hospital that is short in scenario $\omega$ but committed $a_j = 0$ cannot receive. This is the insurance logic: pay the premium before you know you need coverage.

#### Illustrative Prisoner's Dilemma (teaching example, not simulation output)

| A / B | Share | Retain |
|---|---|---|
| **Share** | (8, 8) | (3, 10) |
| **Retain** | (10, 3) | (5, 5) |

Retain strictly dominates for both players, so the unique Nash equilibrium is (Retain, Retain) at (5, 5), while (Share, Share) at (8, 8) is better for both. Actual payoffs will be computed from the optimizer, not assumed.

---

### Model 4: Repeated game and sustainable cooperation

If sharing decisions repeat with a continuation probability (or discount factor) $\delta \in (0,1)$, cooperation can be sustained by **Grim Trigger**: cooperate while everyone cooperates; if anyone deviates, everyone plays the stage-game Nash equilibrium forever.

Discounted utility:

$$
U_i^{\infty} = \sum_{t=0}^{\infty} \delta^{t}\, u_i^{t}
$$

#### Payoffs come from the simulation, not from a made-up game

Pick a **target profile** $a^{C}$ (full sharing, or the social optimum) and a **punishment profile** $a^{P}$ (the stage Nash equilibrium). For each hospital $i$:

$$
u_i^{C} = EU_i(a^{C}), \qquad
u_i^{T} = \max_{a_i}\, EU_i\big(a_i,\, a^{C}_{-i}\big), \qquad
u_i^{P} = EU_i(a^{P})
$$

Cooperation is a subgame-perfect equilibrium outcome under Grim Trigger iff, for every hospital,

$$
\frac{u_i^{C}}{1-\delta} \;\ge\; u_i^{T} + \frac{\delta\, u_i^{P}}{1-\delta}
\quad\Longleftrightarrow\quad
\boxed{\;\delta \;\ge\; \delta_i^{*} = \frac{u_i^{T} - u_i^{C}}{u_i^{T} - u_i^{P}}\;}
$$

so the system threshold is $\delta^{*} = \max_i \delta_i^{*}$.

**Validity checks before using the formula:**
- Each hospital faces a Prisoner's Dilemma: $u^{T} > u^{C} > u^{P} > u^{S}$ (sucker payoff $u^{S}$ = share while others retain).
- Mutual cooperation beats alternating exploitation: $2u^{C} > u^{T} + u^{S}$.
- $u_i^{C} > u_i^{P}$ for every $i$, otherwise there is nothing to sustain.
- If $u_i^{T} \le u_i^{C}$, cooperation is already a best response and $\delta_i^{*} \le 0$.

**Worked check (teaching payoffs):** $u^{T}=10,\ u^{C}=8,\ u^{P}=5 \Rightarrow \delta^{*} = (10-8)/(10-5) = 0.4$.

**Limitation:** with a known final round, backward induction unravels cooperation in a finitely repeated Prisoner's Dilemma. We therefore use an indefinite horizon.

---

### Model 5: Demand uncertainty and evaluation

**Scenario set** $\Omega$ (interpretable, 4 to 10 scenarios):
- normal demand,
- surge at one hospital,
- surge at several hospitals,
- surge in one blood group.

**Monte Carlo layer** (robustness): draw demand as $q^{\omega}_{ir} \sim \mathrm{Poisson}(\mu_{ir}\,\xi^{\omega}_{i})$, where $\mu_{ir}$ is a base rate and $\xi^{\omega}_i$ is a hospital surge multiplier. Use $N \ge 1000$ draws. Report means with 95% confidence intervals. Use **common random numbers**: every mechanism and every profile sees the same draws, so differences are not sampling noise.

**Social cost** (same weights for every mechanism, so PoA compares like with like):

$$
\mathcal{S}(a, \omega) = \lambda_s \sum_{i,r} s_{ir} + \lambda_t\, TC + \lambda_p\, SC + \bar{\eta} \sum_{i} F_i(L_i), \qquad
\bar{\mathcal{S}}(a) = \sum_{\omega} P(\omega)\,\mathcal{S}(a, \omega)
$$

Hospital weights $\alpha_i, \beta_i, \gamma_i, \eta_i$ default to the system weights. Heterogeneous weights are a sensitivity experiment, because then equilibria can also deviate from $\mathcal{S}$ for non-strategic reasons.

**Price of Anarchy and Price of Stability** (over pure Nash equilibria $\mathrm{NE}$ and the social optimum $a^{\mathrm{SO}} = \arg\min_a \bar{\mathcal{S}}(a)$ under open access):

$$
\boxed{\;\mathrm{PoA} = \frac{\max_{a \in \mathrm{NE}} \bar{\mathcal{S}}(a)}{\bar{\mathcal{S}}(a^{\mathrm{SO}})}\;}
\qquad
\boxed{\;\mathrm{PoS} = \frac{\min_{a \in \mathrm{NE}} \bar{\mathcal{S}}(a)}{\bar{\mathcal{S}}(a^{\mathrm{SO}})}\;}
$$

Both are at least 1. If the denominator is zero, report the **absolute cost gap** instead.

---

## 8. Mechanisms compared

| Code | Name | Rule | Role |
|---|---|---|---|
| **M0** | No sharing | All transfer arcs removed | Baseline |
| **M1** | Strategic, open access | Equilibrium of the game, inflow cap $V = \hat q$ | Realistic free-riding game |
| **M2** | Strategic, reciprocity | Equilibrium of the game, inflow cap $V = \lfloor a_j \hat q \rfloor$ | Mechanism lever |
| **M3-pool** | Centralized, full pooling | $a = (1,\dots,1)$, open access | Full cooperation reference |
| **M3-opt** | Centralized, social optimum | Planner picks $a^{\mathrm{SO}}$, open access | Benchmark for PoA and PoS |

M3-opt is optimal **within the strategy space**, which is the standard PoA definition. M3-pool is also in that space, so $\bar{\mathcal{S}}(a^{\mathrm{SO}}) \le \bar{\mathcal{S}}(\text{pool})$. Both are reported.

---

## 9. Metrics

| Metric | Definition |
|---|---|
| Demand fulfillment rate | $100 \times \dfrac{\sum q - \sum s}{\sum q}$ |
| Unmet demand (UD) | $\sum_{i,r} s_{ir}$ |
| Transport cost | $TC$ |
| Substitution cost | $SC$ |
| Inventory retained | $\sum_{i,g} L_{ig}$ (before replenishment) |
| Future exposure | $\sum_i F_i(L_i)$ |
| Social cost | $\bar{\mathcal{S}}(a)$ |
| Cooperation efficiency | $\dfrac{UD_{M0} - UD_{k}}{UD_{M0} - UD_{\text{pool}}}$ for mechanism $k$ (defined when the denominator is positive) |
| PoA, PoS | See Model 5 |
| Cooperation threshold | $\delta^{*}$ from Model 4 |

---

## 10. Experimental design

```mermaid
flowchart LR
  S["Scenario generator with common random numbers"] --> M0["M0 No sharing"]
  S --> M1["M1 Open access game"]
  S --> M2["M2 Reciprocity game"]
  S --> M3["M3 Central planner"]
  M0 --> R["Metrics with confidence intervals"]
  M1 --> R
  M2 --> R
  M3 --> R
  R --> P["PoA, PoS, cooperation efficiency"]
  R --> D["Delta threshold for repeated play"]
```

| # | Experiment | Output |
|---|---|---|
| E1 | Derive compatibility matrix from the predicate; check T1 to T7 | Verified logic layer |
| E2 | Check the flow solver against brute-force enumeration on tiny instances | Verified optimizer |
| E3 | Enumerate all profiles under M1; list pure Nash equilibria | Answer to RQ1 |
| E4 | Repeat under M2 | Answer to RQ2 |
| E5 | Compute PoA and PoS for M1 and M2 | Answer to RQ3 |
| E6 | Compute $\delta_i^{*}$ and the validity checks | Answer to RQ4 |
| E7 | Sweep reserves $M$, cost split $\theta$, transport cost, surge size, future-exposure weight $\eta$ | Answer to RQ5 |

**Required demonstration scenario (live):** a surge at one hospital. The reviewer changes one hospital's strategy and sees transfers, shortages, utilities and equilibria update.

---

## 11. Worked example (mechanics only)

> This shows how the rules operate. It is **not** a result, and no equilibrium is claimed.

Single group O+ only (so no substitution). Reserves $M_A = 8$, $M_C = 5$, $M_B = 0$. Stock and demand:

| Hospital | Stock | Demand | After local-first: $\hat I$ | $\hat q$ |
|---|---|---|---|---|
| A | 30 | 10 | 20 | 0 |
| B | 5 | 20 | 0 | 15 |
| C | 15 | 12 | 3 | 0 |

Export caps at $a = 1$: $E_A = 20 - 8 = 12$, $E_C = \max(0, 3 - 5) = 0$. Hospital C has nothing to offer.

**Open access** (B can always receive):

| $a_A$ | $E_A$ | Units B can receive | Unmet at B |
|---|---|---|---|
| 0 | 0 | 0 | 15 |
| 0.5 | 6 | 6 | 9 |
| 1 | 12 | 12 | 3 |

**Reciprocity** with $a_A = 1$ (B's inflow cap is $\lfloor a_B \cdot 15 \rfloor$):

| $a_B$ | $V_B$ | Units B can receive | Unmet at B |
|---|---|---|---|
| 0 | 0 | 0 | 15 |
| 0.5 | 7 | 7 | 8 |
| 1 | 15 | 12 | 3 |

Under open access, B's commitment is irrelevant to what it receives. Under reciprocity, it gates access. That is exactly the incentive difference the project tests.

---

## 12. Manual verification checklist

**Logic layer**
- [ ] Derived matrix has exactly 27 compatible pairs.
- [ ] O− can donate to all 8 groups. AB+ can receive from all 8.
- [ ] No Rh+ donor is compatible with an Rh− recipient.
- [ ] Compatibility is reflexive, antisymmetric, transitive on all 64 pairs.

**Optimizer**
- [ ] No flow on any incompatible pair.
- [ ] Every hospital's total outflow is at most its stock.
- [ ] Every hospital's exports are at most $E_{ig}(a_i)$, including the floor.
- [ ] Demand balance holds exactly for every $(i, r)$.
- [ ] A hospital with demand 15 and stock 20 and reserve 8 serves all 15 of its own patients.
- [ ] Local substitution is penalized (O− is not burned on O+ for free).
- [ ] All flows are integers. Re-running gives identical output (tie-breaking works).
- [ ] Open access and reciprocity give the same result when all $a_j = 1$.

**Game layer**
- [ ] Exactly $3^n$ profiles evaluated.
- [ ] Equilibrium check re-verified by brute force: no profitable unilateral deviation.
- [ ] Strict and weak equilibria are flagged separately.
- [ ] If no pure equilibrium exists, the fallback path runs and PoA is reported accordingly.

**Repeated game**
- [ ] $u^T > u^C > u^P > u^S$ checked for every hospital before applying the formula.
- [ ] Teaching payoffs (10, 8, 5) reproduce $\delta^{*} = 0.4$.

**Evaluation**
- [ ] Identical random draws used across mechanisms.
- [ ] Zero-cost denominators produce the absolute-gap report, not a division error.
- [ ] Social cost uses system weights everywhere.

---

## 13. Frozen decisions

| Topic | Decision |
|---|---|
| Timing | Strategies chosen ex ante, demand realized, then clearing |
| Strategy space | $a_i \in \{0, 0.5, 1\}$ per hospital, uniform across groups |
| Local-first | Identical-group stock serves own demand before any export |
| Reserve | Limits exports only, never own use |
| Rounding | Floors on export and inflow caps |
| Access rule | M1 open access (baseline), M2 reciprocity (mechanism lever) |
| Retention incentive | Future exposure $F_i$ (one-step lookahead), not an artificial sharing reward |
| Transport cost split | Sender $\theta$, receiver $1-\theta$, baseline $\theta = 0.5$ |
| Substitution cost owner | Hospital that owns the donated or used unit |
| Social cost | Common system weights, includes future exposure |
| Centralized benchmark | Social optimum over the strategy space (M3-opt), full pooling also reported |
| Equilibrium concept | Pure Nash by enumeration; fallback below |
| Repeated game | Grim Trigger, indefinite horizon, payoffs from simulation |
| Solver tie-breaking | Deterministic arc-cost perturbation |
| Hospitals | 3 core, up to 5 stress |

---

## 14. Corrections log

What changed from the earlier drafts, and why.

| # | Problem | Fix |
|---|---|---|
| 1 | Reserve capped *local use plus exports*, so a hospital could not serve its own patients | Reserve now limits **exports only**. Added explicit local-first step |
| 2 | Substitution penalty applied to transfers only, so O− could be burned locally for free | Penalty applies to local **and** transferred units |
| 3 | Free-riding was built in but never stated | Two explicit access rules: open access (M1) and reciprocity (M2) |
| 4 | Information timing undefined | Strategies ex ante, demand ex post, clearing after demand |
| 5 | Cost attribution undefined, so utilities were undefined | Fixed: own shortage, split transport via $\theta$, owner pays substitution |
| 6 | Social cost and hospital utilities used unlike weights | Social cost uses common system weights |
| 7 | Pure Nash equilibrium might not exist | Fallback to mixed or ε-equilibrium; PoA handling specified |
| 8 | Fractional units from $a_i = 0.5$ | Floors on all caps |
| 9 | Network construction left implicit | Export hub and inflow gate keep the model a pure min-cost flow |
| 10 | Grim-trigger payoffs were invented | Estimated from simulated expected utilities, with validity checks and an $n$-player generalization |
| 11 | Symbol clashes ($R$, $D$, $s$, $\alpha$, $\beta$) | One notation table, one meaning per symbol |
| 12 | **Retention incentive was missing.** With local-first plus reserve, a hospital had no *future* reason to retain, only a cost reason | Added future-exposure term $F_i$ (one-step lookahead). This is a new modelling addition and the most important change |
| 13 | Compatibility was a lookup table | Antigen-set predicate, derived matrix, theorems T1 to T7 |
| 14 | Leftover chat artifacts (stray CSS block, tracking links, broken images) | Removed |
| 15 | Section 3.2.1 and Section 5 used different stock values for Hospital C | Single consistent set in the worked example |

---

## 15. Risks and fallbacks

| Risk | Fallback |
|---|---|
| No pure Nash equilibrium exists | Compute a mixed equilibrium on the 3-strategy game, or report an ε-equilibrium. Report that case; do not leave PoA undefined |
| Many weak equilibria from indifferent hospitals | Report all, flag strict ones, and note which hospitals are indifferent |
| Future-exposure computation is slow | Cache $F_i$ by leftover-stock vector; it depends only on $L_i$ |
| $3^5$ profiles times many scenarios is slow | Run $n=3$ as the core; use $n=5$ with the finite scenario set only |
| Results depend heavily on invented weights | Sensitivity sweeps (E7). Treat weights as assumptions, never as measurements |
| Reviewers ask for clinical realism | State the clinical boundary. This is a decision-support simulation, not a transfusion tool |

---

## 16. Course concept mapping

| Course | Concepts actually used |
|---|---|
| **Logic and Combinatorics** | Predicate logic, quantifiers, universal instantiation and generalization, subset relation, partial orders, counting (27 pairs), graph modelling, min-cost flow, combinatorial optimization, discrete probability |
| **Game Theory** | Strategic-form games, utilities, dominant strategies, best response, Nash equilibrium, Prisoner's Dilemma, mechanism design (reciprocity), repeated games, discounting, Grim Trigger, Price of Anarchy and Price of Stability |

Concepts deliberately **not** forced in: generating functions, Catalan numbers, derangements, Bertrand competition, Bayesian games (optional later), expiry modelling.

---

*Implementation note (non-binding): technology stack is chosen after this formulation is frozen. Any solver must accept integer costs, so scale all costs before solving.*