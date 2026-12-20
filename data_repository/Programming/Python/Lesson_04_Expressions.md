![Grace Murray Hopper at the UNIVAC keyboard](/apps/image-cdn/v1/f=webp/apps/archive/20250916.165151/resources/97ea3dc65a9e603399085e51863d8b7eab102e1d)

Figure 2.1 credit: modification of work "Grace Hopper at Univac I console", courtesy of the Computer History Museum

## Chapter Outline

[2.1 The Python shell](2-1-the-python-shell)

[2.2 Type conversion](2-2-type-conversion)

[2.3 Mixed data types](2-3-mixed-data-types)

[2.4 Floating-point errors](2-4-floating-point-errors)

[2.5 Dividing integers](2-5-dividing-integers)

[2.6 The math module](2-6-the-math-module)

[2.7 Formatting code](2-7-formatting-code)

[2.8 Python careers](2-8-python-careers)

[2.9 Chapter summary](2-9-chapter-summary)

A computer program is a sequence of statements that run one after the other. In Python, many statements consist of one or more expressions. An expression represents a single value to be computed. Ex: The expression `3*x - 5` evaluates to `7` when `x` is `4`. Learning to recognize expressions opens the door for programming all kinds of interesting calculations.

Expressions are often a combination of literals, variables, and operators. In the previous example, `3` and `5` are literals, `x` is a variable, and `*` and `-` are operators. Expressions can be arbitrarily long, consisting of many calculations. Expressions can also be as short as one value. Ex: In the assignment statement `x = 5`, the literal `5` is an expression.

The [Statements](1-introduction) chapter introduced simple expressions like `1 * 2` and `"Hi " + "there"`. This chapter explores other kinds of expressions for working with numbers and strings. The first section shows a great way to experiment with expressions using a Python shell. Later sections present more details about integers and floating-point numbers, explain how to import and use the `math` module, and show how to make long lines of code easier to read.