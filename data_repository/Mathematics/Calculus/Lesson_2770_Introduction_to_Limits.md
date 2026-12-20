# Introduction to Limits

## Introduction

**Limits** are the foundation of modern calculus and analysis, providing a precise way to describe how mathematical functions behave as their inputs approach specific values. The concept of limits answers questions about what happens when we get *arbitrarily close* to a certain point, even if a function isn’t defined at that point. This is especially important when studying functions that may not behave nicely everywhere, such as those with jumps, holes, or asymptotes.

Understanding limits is critical because they unlock the tools of calculus. The *derivative*, which measures how a function changes, and the *integral*, which measures area under curves, are both built upon the formal concept of limits[1][4][6]. Without limits, these powerful ideas would have no rigorous mathematical foundation.

In this lesson, you will learn what limits are, why they are so important, and how to evaluate them for different types of functions. We will explore the key terminology, work through step-by-step examples, and see how limits apply not just in mathematics, but also in science, engineering, and real-world situations.

By the end of this lesson, you will be able to:
- Explain what a limit is and why it matters.
- Use limit notation and language precisely.
- Evaluate limits using different methods.
- Apply limits to solve problems in mathematics and understand connections to other fields.

## Core Concepts

### What Is a Limit?

A **limit** describes the value that a function \( f(x) \) approaches as the input \( x \) gets closer and closer to a specific value, often denoted as \( a \)[1][2][5]. Formally, we write:

\[
\lim_{x \to a} f(x) = L
\]

This means “as \( x \) approaches \( a \), the function \( f(x) \) approaches the value \( L \)”[5][6].

### Key Terminology

- **Approaches:** Getting closer and closer to a value but not necessarily reaching it.
- **Function (\( f(x) \)):** A rule that assigns each input \( x \) to one output.
- **Limit (\( L \)):** The value the function gets closer to as \( x \) nears \( a \).
- **Point of Approach (\( a \)):** The value that \( x \) gets close to.
- **Left-hand Limit (\( \lim_{x \to a^-} f(x) \)):** The value \( f(x) \) approaches as \( x \) approaches \( a \) from the left.
- **Right-hand Limit (\( \lim_{x \to a^+} f(x) \)):** The value \( f(x) \) approaches as \( x \) approaches \( a \) from the right.
- **Does Not Exist (DNE):** If the function does not approach a single value, we say the limit does not exist.

### Limit Notation

- **Basic:** \( \lim_{x \to a} f(x) \)
- **From the left:** \( \lim_{x \to a^-} f(x) \)
- **From the right:** \( \lim_{x \to a^+} f(x) \)

### Historical Context

The idea of limits dates back to **Archimedes of Syracuse** (287–212 BC), who used methods similar to limits to find the area and volume of curved shapes[1]. Later, **Isaac Newton** (1642–1727) and **Gottfried Leibniz** (1646–1716) independently developed calculus in the 17th century, with limits as its logical core[1][4]. The precise, modern definition (using ε and δ) was formalized in the 19th century by mathematicians like **Augustin-Louis Cauchy** and **Karl Weierstrass**[2][3].

## Detailed Explanations

### Understanding Limits Intuitively

Imagine you are walking toward a door. You keep moving halfway to the door each time:
- First, you move halfway.
- Then, you move half the remaining distance.
- Then, half of that, and so on.

You get *closer and closer* to the door, but never exactly reach it. The **limit** describes where you are heading—the door—even if you never actually arrive. This is similar to **Zeno’s paradox**, one of the earliest explorations of the idea of limits[1].

### The Formal Definition

Suppose you have a function \( f(x) \), and you want to know what happens as \( x \) gets closer to a value \( a \). We say:

\[
\lim_{x \to a} f(x) = L
\]

if for every number \( \varepsilon > 0 \), there exists a number \( \delta > 0 \) such that whenever \( 0 < |x - a| < \delta \), it follows that \( |f(x) - L| < \varepsilon \)[2][3].

In simple terms:
- You can make \( f(x) \) as close as you like to \( L \) (within any small distance \( \varepsilon \)).
- By taking \( x \) close enough to \( a \) (within a distance \( \delta \)), but not exactly at \( a \).

### Step-by-Step: Evaluating Limits

#### 1. **Direct Substitution**

If \( f(x) \) is continuous at \( x = a \), just plug in \( x = a \):

\[
\lim_{x \to a} f(x) = f(a)
\]

#### 2. **Factoring and Simplification**

If substitution gives an undefined result (like \( 0/0 \)), try to factor and simplify before taking the limit.

#### 3. **Numerical Approach**

Create a table of values for \( x \) approaching \( a \) from both sides, and see what value \( f(x) \) gets close to.

#### 4. **Graphical Approach**

Examine the graph of \( f(x) \) and see what \( y \)-value the function approaches as \( x \) nears \( a \).

#### 5. **One-Sided Limits**

Sometimes the left and right limits are not the same. Both must agree for the overall limit to exist.

### Limits That Do Not Exist

If \( f(x) \) approaches different values from the left and right, or grows without bound, the limit does not exist (DNE).

### Infinite Limits and Limits at Infinity

- **Infinite limit:** If \( f(x) \) increases or decreases without bound as \( x \) approaches \( a \), we write: \(\lim_{x \to a} f(x) = \infty\) or \(-\infty\).
- **Limit at infinity:** Describes the behavior of \( f(x) \) as \( x \) gets very large or very small (\(x \to \infty\) or \(x \to -\infty\)).

## Examples and Applications

### Example 1: Direct Substitution

Find \(\lim_{x \to 3} (2x + 1)\).

**Solution:**

Since \(2x + 1\) is continuous everywhere, substitute \(x = 3\):

\[
\lim_{x \to 3} (2x + 1) = 2 \times 3 + 1 = 7
\]

### Example 2: Factoring

Find \(\lim_{x \to 2} \frac{x^2 - 4}{x - 2}\).

**Solution:**

Direct substitution gives \(0/0\), so factor numerator:

\[
x^2 - 4 = (x-2)(x+2)
\]

So
\[
\frac{x^2 - 4}{x - 2} = \frac{(x-2)(x+2)}{x-2} = x+2, \quad x \ne 2
\]

Now substitute:
\[
\lim_{x \to 2} (x + 2) = 2 + 2 = 4
\]

### Example 3: One-Sided Limits

Let

\[
f(x) = \begin{cases}
1 & x < 0 \\
2 & x \geq 0
\end{cases}
\]

Find \(\lim_{x \to 0^-} f(x)\), \(\lim_{x \to 0^+} f(x)\), and \(\lim_{x \to 0} f(x)\).

**Solution:**

- Left-hand (\(x \to 0^-\)): \(f(x) = 1\)
- Right-hand (\(x \to 0^+\)): \(f(x) = 2\)
- Since left and right limits differ, \(\lim_{x \to 0} f(x)\) **does not exist**.

### Example 4: Numerical Table

Find \(\lim_{x \to 1} \frac{x^2 - 1}{x - 1}\).

**Solution:**

- Substitute \(x = 1\): \(0/0\) (undefined).
- Try values close to 1:

| \(x\)   | \(f(x)\)         |
|---------|------------------|
| 0.9     | 1.9              |
| 0.99    | 1.99             |
| 1.01    | 2.01             |
| 1.1     | 2.1              |

As \(x \to 1\), \(f(x) \to 2\).

### Example 5: Limits at Infinity

Find \(\lim_{x \to \infty} \frac{2x + 1}{x}\).

**Solution:**

Divide numerator and denominator by \(x\):

\[
\lim_{x \to \infty} \frac{2x + 1}{x} = \lim_{x \to \infty} \left( 2 + \frac{1}{x} \right ) = 2 + 0 = 2
\]

### Case Study: Limits in Science

**Radioactive decay** is modeled by a function \(N(t) = N_0 e^{-kt}\), where \(N_0\) is the initial amount and \(k\) a constant. As time \(t \to \infty\):

\[
\lim_{t \to \infty} N(t) = N_0 \cdot 0 = 0
\]

This means eventually, almost no radioactive atoms remain.

### Case Study: Limits in History

Archimedes used a method of “exhaustion”—approximating the area of a circle with polygons of more and more sides. The **limit** of the area of these polygons, as the number of sides increases, gives the area of the circle[1].

## Real-World Applications

- **Physics:** Calculating instantaneous speed (derivative) as the limit of average speed over shorter intervals.
- **Chemistry:** Determining reaction rates as concentrations approach certain values.
- **Biology:** Modeling population growth as time approaches infinity.
- **Economics:** Marginal cost is the limit of the change in cost per additional unit as the change becomes very small.
- **Engineering:** Stress analysis in materials as strain approaches zero.
- **Computer Science:** Calculating error tolerance in algorithms as input values approach a threshold.

## Summary

- **Limits** are about what value a function approaches as the input gets close to a certain number.
- Limits form the backbone of calculus, making it possible to define derivatives (slopes of curves) and integrals (areas under curves)[1][2][4][6].
- There are multiple ways to evaluate limits: direct substitution, factoring, numerical tables, and graphs.
- The precise definition (ε-δ) formalizes the idea of “arbitrary closeness.”
- Limits are essential in science, engineering, and real life for modeling change and understanding behaviors at boundaries.

## Practice/Reflection

### Practice Problems

1. **Direct Substitution**
   - Find \(\lim_{x \to 4} (3x - 5)\).

2. **Factoring**
   - Find \(\lim_{x \to 1} \frac{x^2 - 1}{x - 1}\).

3. **One-Sided Limit**
   - Given \(f(x) = \begin{cases} 2x + 1 & \text{if } x < 2 \\ 5 & \text{if } x \geq 2 \end{cases}\), find \(\lim_{x \to 2^-} f(x)\), \(\lim_{x \to 2^+} f(x)\), and \(\lim_{x \to 2} f(x)\).

4. **Limits That Do Not Exist**
   - Find \(\lim_{x \to 0} \frac{1}{x}\).

5. **Limit at Infinity**
   - Find \(\lim_{x \to \infty} \frac{5x^2 + 1}{x^2}\).

### Answers

1. Substitute \(x = 4\): \(3 \times 4 - 5 = 12 - 5 = \mathbf{7}\).
2. Factor numerator: \(x^2 - 1 = (x-1)(x+1)\). Cancel \(x-1\): limit is \(x+1\) at \(x=1\), so \(\mathbf{2}\).
3. Left: \(2 \times 2 + 1 = 5\). Right: \(5\). Overall limit: \(5\).
4. As \(x\) approaches 0 from the left, function goes to \(-\infty\); from right, goes to \(+\infty\). Limit **does not exist**.
5. Divide top and bottom by \(x^2\): \(\frac{5 + 1/x^2}{1} \to 5\) as \(x \to \infty\).

---

Reflect on which method (substitution, factoring, table, graph) feels most intuitive to you. Try explaining the idea of a limit to a younger student or family member—can you give an example from daily life, like walking toward a wall or filling a glass of water, where you get closer and closer without quite reaching a target?