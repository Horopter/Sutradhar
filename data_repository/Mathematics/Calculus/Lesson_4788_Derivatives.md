# Derivatives

## Introduction

Derivatives are one of the most fundamental concepts in calculus, serving as a mathematical tool to measure how a function changes as its input changes. The derivative of a function at a chosen input value describes the rate of change of the function near that input. In simpler terms, the derivative tells us how steep a curve is at a particular point, or how fast something is changing at a specific instant. This concept is crucial not only in mathematics but also in physics, engineering, economics, and many other fields where understanding rates of change is essential.

The idea of the derivative was developed independently by Sir Isaac Newton and Gottfried Wilhelm Leibniz in the late 17th century. Newton, working on problems in physics, needed a way to describe instantaneous velocity and acceleration, while Leibniz approached the problem from a more geometric perspective, focusing on tangents to curves. Their work laid the foundation for modern calculus and revolutionized the way we understand motion, change, and the natural world.

In this lesson, students will learn the definition of a derivative, the rules for finding derivatives, and how to apply these concepts to solve real-world problems. By the end of the lesson, students will be able to calculate derivatives of various functions, interpret the meaning of a derivative in context, and use derivatives to analyze and solve problems in mathematics and science.

## Core Concepts

### Definition of a Derivative

The derivative of a function \( f(x) \) at a point \( x = a \) is defined as the limit of the difference quotient as \( h \) approaches zero:

\[
f'(a) = \lim_{h \to 0} \frac{f(a+h) - f(a)}{h}
\]

This limit, if it exists, gives the slope of the tangent line to the graph of \( f(x) \) at the point \( (a, f(a)) \). The derivative can also be written as \( \frac{df}{dx} \) or \( \frac{d}{dx}f(x) \).

### Key Terminology

- **Function**: A rule that assigns to each input exactly one output.
- **Limit**: The value that a function approaches as the input approaches some value.
- **Tangent Line**: A line that touches a curve at a single point and has the same slope as the curve at that point.
- **Rate of Change**: The speed at which a quantity changes with respect to another quantity.
- **Differentiable**: A function is differentiable at a point if its derivative exists at that point.

### Rules of Differentiation

- **Power Rule**: If \( f(x) = x^n \), then \( f'(x) = nx^{n-1} \).
- **Sum Rule**: If \( f(x) = g(x) + h(x) \), then \( f'(x) = g'(x) + h'(x) \).
- **Difference Rule**: If \( f(x) = g(x) - h(x) \), then \( f'(x) = g'(x) - h'(x) \).
- **Product Rule**: If \( f(x) = g(x)h(x) \), then \( f'(x) = g'(x)h(x) + g(x)h'(x) \).
- **Quotient Rule**: If \( f(x) = \frac{g(x)}{h(x)} \), then \( f'(x) = \frac{g'(x)h(x) - g(x)h'(x)}{[h(x)]^2} \).
- **Chain Rule**: If \( f(x) = g(h(x)) \), then \( f'(x) = g'(h(x))h'(x) \).

## Detailed Explanations

### Step-by-Step Process for Finding Derivatives

1. **Identify the Function**: Determine the function \( f(x) \) for which you want to find the derivative.
2. **Apply the Definition**: Use the definition of the derivative to set up the difference quotient.
3. **Simplify the Expression**: Simplify the difference quotient as much as possible.
4. **Take the Limit**: Evaluate the limit as \( h \) approaches zero.
5. **Use Rules of Differentiation**: For more complex functions, apply the appropriate rules of differentiation.

### Example: Finding the Derivative of \( f(x) = x^2 \)

1. **Identify the Function**: \( f(x) = x^2 \)
2. **Apply the Definition**:
   \[
   f'(x) = \lim_{h \to 0} \frac{(x+h)^2 - x^2}{h}
   \]
3. **Simplify the Expression**:
   \[
   f'(x) = \lim_{h \to 0} \frac{x^2 + 2xh + h^2 - x^2}{h} = \lim_{h \to 0} \frac{2xh + h^2}{h} = \lim_{h \to 0} (2x + h)
   \]
4. **Take the Limit**:
   \[
   f'(x) = 2x
   \]

### Example: Using the Power Rule

1. **Identify the Function**: \( f(x) = x^3 \)
2. **Apply the Power Rule**:
   \[
   f'(x) = 3x^2
   \]

### Example: Using the Sum Rule

1. **Identify the Function**: \( f(x) = x^2 + 3x \)
2. **Apply the Sum Rule**:
   \[
   f'(x) = \frac{d}{dx}(x^2) + \frac{d}{dx}(3x) = 2x + 3
   \]

### Example: Using the Product Rule

1. **Identify the Function**: \( f(x) = x^2 \cdot \sin(x) \)
2. **Apply the Product Rule**:
   \[
   f'(x) = \frac{d}{dx}(x^2) \cdot \sin(x) + x^2 \cdot \frac{d}{dx}(\sin(x)) = 2x \sin(x) + x^2 \cos(x)
   \]

### Example: Using the Quotient Rule

1. **Identify the Function**: \( f(x) = \frac{x^2}{x+1} \)
2. **Apply the Quotient Rule**:
   \[
   f'(x) = \frac{\frac{d}{dx}(x^2) \cdot (x+1) - x^2 \cdot \frac{d}{dx}(x+1)}{(x+1)^2} = \frac{2x(x+1) - x^2 \cdot 1}{(x+1)^2} = \frac{2x^2 + 2x - x^2}{(x+1)^2} = \frac{x^2 + 2x}{(x+1)^2}
   \]

### Example: Using the Chain Rule

1. **Identify the Function**: \( f(x) = (x^2 + 1)^3 \)
2. **Apply the Chain Rule**:
   \[
   f'(x) = 3(x^2 + 1)^2 \cdot \frac{d}{dx}(x^2 + 1) = 3(x^2 + 1)^2 \cdot 2x = 6x(x^2 + 1)^2
   \]

## Examples and Applications

### Worked Example: Finding the Derivative of a Polynomial

**Problem**: Find the derivative of \( f(x) = 4x^3 - 2x^2 + 5x - 7 \).

**Solution**:
\[
f'(x) = \frac{d}{dx}(4x^3) - \frac{d}{dx}(2x^2) + \frac{d}{dx}(5x) - \frac{d}{dx}(7) = 12x^2 - 4x + 5
\]

### Worked Example: Finding the Derivative of a Trigonometric Function

**Problem**: Find the derivative of \( f(x) = \sin(x) + \cos(x) \).

**Solution**:
\[
f'(x) = \frac{d}{dx}(\sin(x)) + \frac{d}{dx}(\cos(x)) = \cos(x) - \sin(x)
\]

### Worked Example: Finding the Derivative of an Exponential Function

**Problem**: Find the derivative of \( f(x) = e^x \).

**Solution**:
\[
f'(x) = \frac{d}{dx}(e^x) = e^x
\]

### Case Study: Physics - Motion

**Problem**: A particle moves along a straight line with position given by \( s(t) = t^3 - 6t^2 + 9t \), where \( s \) is in meters and \( t \) is in seconds. Find the velocity and acceleration of the particle at \( t = 2 \) seconds.

**Solution**:
- **Velocity**: \( v(t) = s'(t) = 3t^2 - 12t + 9 \)
  \[
  v(2) = 3(2)^2 - 12(2) + 9 = 12 - 24 + 9 = -3 \text{ m/s}
  \]
- **Acceleration**: \( a(t) = v'(t) = 6t - 12 \)
  \[
  a(2) = 6(2) - 12 = 12 - 12 = 0 \text{ m/s}^2
  \]

### Case Study: Economics - Marginal Cost

**Problem**: The cost function for producing \( x \) units of a product is \( C(x) = 1000 + 50x + 0.1x^2 \). Find the marginal cost when \( x = 100 \).

**Solution**:
- **Marginal Cost**: \( C'(x) = 50 + 0.2x \)
  \[
  C'(100) = 50 + 0.2(100) = 50 + 20 = 70 \text{ dollars per unit}
  \]

## Real-World Applications

### Physics

- **Velocity and Acceleration**: Derivatives are used to find the velocity and acceleration of moving objects.
- **Optimization**: Derivatives help in finding the maximum and minimum values of functions, which is useful in optimizing physical systems.

### Engineering

- **Control Systems**: Derivatives are used in control systems to design feedback mechanisms.
- **Structural Analysis**: Derivatives help in analyzing the stability and strength of structures.

### Economics

- **Marginal Analysis**: Derivatives are used to find marginal cost, marginal revenue, and marginal profit.
- **Optimization**: Derivatives help in maximizing profit and minimizing cost.

### Biology

- **Population Growth**: Derivatives are used to model population growth and decay.
- **Pharmacokinetics**: Derivatives help in understanding how drugs are absorbed and eliminated from the body.

## Summary

Derivatives are a powerful tool in calculus that allow us to measure the rate of change of a function. They are defined as the limit of the difference quotient and can be found using various rules such as the power rule, sum rule, difference rule, product rule, quotient rule, and chain rule. Derivatives have numerous applications in physics, engineering, economics, and biology, making them an essential concept in many fields. By understanding derivatives, students can analyze and solve a wide range of real-world problems.

## Practice/Reflection

### Problems

1. **Find the derivative of \( f(x) = 3x^4 - 2x^3 + x - 5 \).**
   - **Solution**: \( f'(x) = 12x^3 - 6x^2 + 1 \)

2. **Find the derivative of \( f(x) = \tan(x) \).**
   - **Solution**: \( f'(x) = \sec^2(x) \)

3. **Find the derivative of \( f(x) = \ln(x) \).**
   - **Solution**: \( f'(x) = \frac{1}{x} \)

4. **A particle moves along a straight line with position given by \( s(t) = 2t^2 - 3t + 1 \). Find the velocity and acceleration at \( t = 3 \) seconds.**
   - **Solution**: 
     - **Velocity**: \( v(t) = s'(t) = 4t - 3 \)
       \[
       v(3) = 4(3) - 3 = 12 - 3 = 9 \text{ m/s}
       \]
     - **Acceleration**: \( a(t) = v'(t) = 4 \)
       \[
       a(3) = 4 \text{ m/s}^2
       \]

5. **The cost function for producing \( x \) units of a product is \( C(x) = 500 + 20x + 0.05x^2 \). Find the marginal cost when \( x = 50 \).**
   - **Solution**: 
     - **Marginal Cost**: \( C'(x) = 20 + 0.1x \)
       \[
       C'(50) = 20 + 0.1(50) = 20 + 5 = 25 \text{ dollars per unit}
       \]

### Reflection Questions

1. **What is the significance of the derivative in real-world applications?**
2. **How does the derivative help in understanding the behavior of a function?**
3. **Can you think of a real-world scenario where derivatives are used?**

By working through these problems and reflecting on the concepts, students will deepen their understanding of derivatives and their applications.