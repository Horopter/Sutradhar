# Quadratic Equations

## Introduction

A **quadratic equation** is a mathematical statement that involves a variable raised to the second power, or squared. Its general form is \( ax^2 + bx + c = 0 \), where \( a \), \( b \), and \( c \) are constants and \( a \neq 0 \)[1]. Quadratic equations are a cornerstone of Algebra and form the foundation for understanding more complex mathematical ideas, including functions and polynomial equations. 

Quadratic equations are not just abstract algebraic concepts; they model a wide variety of real-world phenomena. For instance, the path of a thrown ball, the area of a rectangle with a changing side, and even certain patterns in economics and biology can be described using quadratic equations[1][3]. Because of this, they are essential for students who wish to pursue science, engineering, finance, or data analysis.

In this lesson, you will learn what quadratic equations are, how to recognize and graph them, and, most importantly, how to solve them using several different methods. You will also explore how quadratic equations appear in real-life situations and why their solutions—called roots—are so important in mathematics and science.

By the end of this lesson, you will:
- Understand the definition and forms of quadratic equations.
- Learn key terminology such as “parabola,” “vertex,” “discriminant,” and “roots.”
- Solve quadratic equations using factoring, completing the square, and the quadratic formula.
- Apply quadratic equations to mathematical, scientific, and real-world problems.
- Practice your skills with worked examples and review problems.

## Core Concepts

### Definition and Standard Form

A **quadratic equation** is a second-degree polynomial equation of the form:

\[
ax^2 + bx + c = 0
\]
where:
- \( a \), \( b \), \( c \) are real numbers (constants),
- \( a \neq 0 \) (if \( a = 0 \), the equation becomes linear, not quadratic),
- \( x \) is the variable or unknown[1].

### Key Terminology

- **Coefficient**: The numbers \( a \), \( b \), and \( c \) in the equation.
- **Quadratic Term**: The term involving \( x^2 \) (i.e., \( ax^2 \)).
- **Linear Term**: The term involving \( x \) (i.e., \( bx \)).
- **Constant Term**: The term with no variable (i.e., \( c \)).
- **Roots/Solutions/Zeros**: The values of \( x \) that make the equation true (\( ax^2 + bx + c = 0 \)).
- **Parabola**: The shape of the graph of a quadratic function; it is a U-shaped curve that opens either upward (\( a > 0 \)) or downward (\( a < 0 \))[1][6].
- **Vertex**: The highest or lowest point on the parabola, depending on the direction it opens (minimum if \( a > 0 \), maximum if \( a < 0 \)).
- **Axis of Symmetry**: A vertical line that divides the parabola into two mirror images, given by \( x = -\frac{b}{2a} \).
- **Discriminant**: The expression under the square root in the quadratic formula, defined as \( D = b^2 - 4ac \). It determines the nature of the roots.
- **Factored Form**: An alternative form, \( a(x - p)(x - q) = 0 \), where \( p \) and \( q \) are the roots[1].
- **Vertex Form**: Another form, \( a(x - h)^2 + k = 0 \), with the vertex at \( (h, k) \)[1].

### Graphical Representation

- The graph of \( y = ax^2 + bx + c \) is called a **parabola**[1][6].
- If \( a > 0 \), the parabola opens upward; if \( a < 0 \), it opens downward.
- The **y-intercept** is at \( (0, c) \).
- The **x-intercepts** (roots) are the points where the parabola crosses the x-axis, i.e., where \( y = 0 \)[1].

### When Are Quadratic Equations Taught?

- **Algebra 1**: Quadratic equations are usually introduced in grades 8–10, depending on the school and program[1][3].
- **Later Courses**: They appear again in Geometry, Algebra II, Pre-Calculus, and standardized tests like the SAT and ACT[1].

## Detailed Explanations

### Forms of Quadratic Equations

Quadratic equations can be written in several forms:

1. **Standard Form**: \( ax^2 + bx + c = 0 \)
   - Most common form for solving quadratics.

2. **Factored Form**: \( a(x - p)(x - q) = 0 \)
   - Useful for identifying roots directly if the quadratic can be factored[1].

3. **Vertex Form**: \( a(x - h)^2 + k = 0 \)
   - Highlights the vertex \((h, k)\) of the parabola[1].

#### Converting Between Forms

- Standard to Factored: Factor the quadratic (if possible).
- Standard to Vertex: Complete the square (process explained below).

### Methods for Solving Quadratic Equations

Quadratic equations can be solved using different algebraic techniques[1][5]:

#### 1. **Factoring**

Factoring is possible when the quadratic expression can be rewritten as a product of two binomials.

**Steps:**
1. Write the equation in standard form: \( ax^2 + bx + c = 0 \).
2. Factor the quadratic expression.
3. Set each factor equal to zero.
4. Solve for \( x \).

*Example:*
\[
x^2 + 5x + 6 = 0
\]
\[
(x + 2)(x + 3) = 0
\]
So, \( x + 2 = 0 \implies x = -2 \), \( x + 3 = 0 \implies x = -3 \)[1].

#### 2. **Using the Quadratic Formula**

The quadratic formula is a universal method that works for all quadratic equations:

\[
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
\]

**Steps:**
1. Write the equation in standard form.
2. Identify \( a \), \( b \), and \( c \).
3. Substitute into the formula.
4. Simplify under the square root (calculate the discriminant).
5. Complete the calculation for \( x \).

*Discriminant (\( D \)):*
\[
D = b^2 - 4ac
\]
- If \( D > 0 \): Two distinct real roots.
- If \( D = 0 \): One real root (repeated).
- If \( D < 0 \): Two complex roots (no real solutions)[1].

*Example:*
\[
x^2 - 2x - 3 = 0
\]
Here, \( a = 1 \), \( b = -2 \), \( c = -3 \).
\[
x = \frac{-(-2) \pm \sqrt{(-2)^2 - 4(1)(-3)}}{2(1)} = \frac{2 \pm \sqrt{4 + 12}}{2} = \frac{2 \pm \sqrt{16}}{2}
\]
\[
x = \frac{2 \pm 4}{2}
\]
So, \( x = 3 \) or \( x = -1 \)[1].

#### 3. **Completing the Square**

Completing the square rewrites a quadratic in the form \( (x + d)^2 = e \).

**Steps:**
1. Ensure \( a = 1 \). If not, divide both sides by \( a \).
2. Move the constant term to the other side.
3. Add the square of half the coefficient of \( x \) to both sides.
4. Write the left side as a square.
5. Solve for \( x \) by taking the square root and isolating \( x \).

*Example:*
\[
x^2 - 6x + 5 = 0
\]
Move 5: \( x^2 - 6x = -5 \)

Take half of -6 (\(-3\)), square it (9), add to both sides:
\[
x^2 - 6x + 9 = -5 + 9
\]
\[
(x - 3)^2 = 4
\]
Take the square root:
\[
x - 3 = \pm 2
\]
\[
x = 3 \pm 2 \implies x = 5, x = 1
\][1].

#### 4. **Graphical Solution**

Graphing the quadratic function \( y = ax^2 + bx + c \) helps visualize the roots as the points where the parabola crosses the x-axis[1][6].

- **x-intercepts:** Roots of the equation.
- **Vertex:** Maximum or minimum point.
- **Axis of symmetry:** \( x = -\frac{b}{2a} \).

### The Discriminant

The discriminant helps determine the nature of the roots without solving the entire equation:

\[
D = b^2 - 4ac
\]

- If \( D > 0 \): **Two distinct real roots**
- If \( D = 0 \): **One real root** (double root)
- If \( D < 0 \): **Two complex roots** (no real x-intercepts)[1][3].

### Connection to Graphs

- The **vertex** can be found at \( x = -\frac{b}{2a} \), and the corresponding \( y \)-value is \( f(-\frac{b}{2a}) \).
- The **roots** (if real) are where the parabola crosses the x-axis.
- The **parabola** is symmetric about the **axis of symmetry**[1][6].

## Examples and Applications

### Worked Examples (Math)

#### Example 1: Factoring

**Solve:** \( x^2 - 5x + 6 = 0 \)

**Solution:**
1. Factor: \( (x - 2)(x - 3) = 0 \)
2. Set each factor to zero: \( x - 2 = 0 \implies x = 2 \), \( x - 3 = 0 \implies x = 3 \)

**Answer:** \( x = 2, 3 \)

---

#### Example 2: Quadratic Formula

**Solve:** \( 2x^2 + 3x - 2 = 0 \)

**Solution:**
- \( a = 2, b = 3, c = -2 \)
- Discriminant: \( D = 3^2 - 4 \cdot 2 \cdot (-2) = 9 + 16 = 25 \)
- Quadratic formula:
\[
x = \frac{-3 \pm \sqrt{25}}{2 \cdot 2} = \frac{-3 \pm 5}{4}
\]
- \( x_1 = \frac{-3 + 5}{4} = \frac{2}{4} = 0.5 \)
- \( x_2 = \frac{-3 - 5}{4} = \frac{-8}{4} = -2 \)

**Answer:** \( x = 0.5, -2 \)

---

#### Example 3: Completing the Square

**Solve:** \( x^2 + 4x + 1 = 0 \)

**Solution:**
1. Move 1: \( x^2 + 4x = -1 \)
2. Half of 4 is 2, squared is 4. Add to both sides:
   \( x^2 + 4x + 4 = -1 + 4 \)
   \( (x + 2)^2 = 3 \)
3. Take the square root:
   \( x + 2 = \pm \sqrt{3} \)
   \( x = -2 \pm \sqrt{3} \)

**Answer:** \( x = -2 + \sqrt{3},\ x = -2 - \sqrt{3} \)

---

### Case Studies (Science/History)

#### Projectile Motion (Physics)

The height \( h \) of a ball thrown upward can be modeled by a quadratic equation:

\[
h = -16t^2 + vt + h_0
\]
where:
- \( t \): time in seconds,
- \( v \): initial velocity (feet/second),
- \( h_0 \): initial height (feet),
- \( -16 \): acceleration due to gravity (feet/second\(^2\)).

**Example:**
A ball is thrown from a 32-foot building with an initial velocity of 16 ft/s. When does it hit the ground?

\[
0 = -16t^2 + 16t + 32
\]

Divide by -16:
\[
0 = t^2 - t - 2
\]
\[
t^2 - t - 2 = 0
\]
Factor:
\[
(t - 2)(t + 1) = 0
\]
So, \( t = 2 \) seconds (negative time does not make sense here).

#### Area Optimization (Geometry)

A rectangle has an area of 30 square meters, and its length is 5 meters more than its width. Find the width.

Let width = \( x \), length = \( x + 5 \):

\[
x(x + 5) = 30
\]
\[
x^2 + 5x - 30 = 0
\]

Use quadratic formula:
- \( a = 1, b = 5, c = -30 \)
- \( D = 25 - 4 \times 1 \times (-30) = 25 + 120 = 145 \)
- \( x = \frac{-5 \pm \sqrt{145}}{2} \)
- \( \sqrt{145} \approx 12.04 \)
- \( x = \frac{-5 + 12.04}{2} = \frac{7.04}{2} \approx 3.52 \)
- Negative width is not possible.

**Width:** \( \approx 3.52 \) meters

## Real-World Applications

Quadratic equations are fundamental for modeling and solving a wide array of real-world problems.

- **Projectile Motion:** As shown above, the path of any object thrown or shot follows a parabolic trajectory, modeled by a quadratic equation[1][3].
- **Engineering:** Structures like arches and suspension bridges use parabolic shapes to distribute weight efficiently.
- **Biology:** Growth patterns, population models, or genetics can sometimes be described by quadratic relationships.
- **Economics & Business:** Maximizing profit and minimizing cost often requires solving quadratic equations (e.g., profit as a function of price)[1].
- **Computer Graphics:** Parabolic curves are used in animation, game design, and rendering smooth transitions.

## Summary

- **Quadratic equations** are equations of the form \( ax^2 + bx + c = 0 \), where \( a \neq 0 \)[1].
- The **roots** or **solutions** are the \( x \)-values that satisfy the equation.
- Quadratics can be solved by **factoring**, the **quadratic formula**, or **completing the square**[1][5].
- The **discriminant** \( b^2 - 4ac \) tells you how many real roots there are.
- The graph of a quadratic equation is a **parabola**, with its shape and direction determined by the coefficient \( a \)[1][6].
- Quadratic equations have *wide-ranging applications* in physics, engineering, biology, economics, and everyday problem-solving[1][3].

## Practice/Reflection

### Practice Problems

1. **Solve by factoring:**
   \[
   x^2 - 7x + 12 = 0
   \]

2. **Solve using the quadratic formula:**
   \[
   3x^2 - 5x + 2 = 0
   \]

3. **Solve by completing the square:**
   \[
   x^2 + 6x + 5 = 0
   \]

4. **Projectile motion:**  
   A stone is thrown upward from a 20-meter tall building with an initial velocity of 10 m/s. The height after \( t \) seconds is given by:
   \[
   h = -5t^2 + 10t + 20
   \]
   When does it hit the ground (\( h=0 \))?

5. **Area problem:**  
   The length of a rectangle is 4 meters more than its width. If the area is 60 square meters, find its dimensions.

### Answers

1. **Factoring:**  
   \( x^2 - 7x + 12 = (x - 3)(x - 4) = 0 \)  
   \( x = 3, 4 \)

2. **Quadratic formula:**  
   \( a = 3, b = -5, c = 2 \)  
   \( D = (-5)^2 - 4 \cdot 3 \cdot 2 = 25 - 24 = 1 \)  
   \( x = \frac{5 \pm 1}{6} \)  
   \( x = 1, \frac{2}{3} \)

3. **Completing the square:**  
   \( x^2 + 6x + 5 = 0 \)  
   \( x^2 + 6x = -5 \)  
   Add 9: \( x^2 + 6x + 9 = 4 \)  
   \( (x + 3)^2 = 4 \)  
   \( x + 3 = \pm 2 \)  
   \( x = -3 \pm 2 \rightarrow x = -1, -5 \)

4. **Projectile motion:**  
   \( 0 = -5t^2 + 10t + 20 \)  
   \( 5t^2 - 10t - 20 = 0 \)  
   \( 