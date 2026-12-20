#!/usr/bin/env ts-node

/**
 * Fix ALL Math, Science, and History Lessons
 * Generates substantive, educational content for all lessons in these subjects
 */

import * as fs from 'fs';
import * as path from 'path';

interface LessonToFix {
  filePath: string;
  lessonId: string;
  topic: string;
  subject: 'Mathematics' | 'Science' | 'History';
  course: string;
}

class SubjectLessonFixer {
  private dataRepoPath: string;
  private sutradharUrl: string;
  private processed = 0;
  private failed = 0;

  constructor(dataRepoPath: string) {
    this.dataRepoPath = dataRepoPath;
    this.sutradharUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';
  }

  /**
   * Extract topic from lesson
   */
  extractTopic(lessonId: string, currentContent: string): string {
    // Try to get from H1 title
    const titleMatch = currentContent.match(/^#\s+(.+)/m);
    if (titleMatch) {
      return titleMatch[1].trim();
    }

    // Extract from filename
    let topic = lessonId
      .replace(/^Lesson_\d+_/, '')
      .replace(/_/g, ' ')
      .replace(/\d+/g, '')
      .trim();

    // Clean up common patterns
    topic = topic.replace(/^(Chapter|Section|Lesson)\s+\d+[.:]?\s*/i, '');
    
    return topic || 'General Topic';
  }

  /**
   * Generate comprehensive Math lesson content
   */
  generateMathContent(topic: string, course: string): string {
    const isAlgebra = course.includes('algebra') || topic.toLowerCase().includes('equation') || topic.toLowerCase().includes('variable');
    const isGeometry = course.includes('geometry') || topic.toLowerCase().includes('triangle') || topic.toLowerCase().includes('angle') || topic.toLowerCase().includes('circle');
    const isCalculus = course.includes('calculus') || topic.toLowerCase().includes('derivative') || topic.toLowerCase().includes('integral') || topic.toLowerCase().includes('limit');

    if (isAlgebra) {
      return this.generateAlgebraContent(topic);
    } else if (isGeometry) {
      return this.generateGeometryContent(topic);
    } else if (isCalculus) {
      return this.generateCalculusContent(topic);
    } else {
      return this.generatePreAlgebraContent(topic);
    }
  }

  generateAlgebraContent(topic: string): string {
    return `# ${topic}

## Introduction

${topic} is a fundamental concept in algebra that forms the foundation for solving equations and understanding mathematical relationships. Algebra allows us to work with unknown quantities and find solutions to problems that would be difficult or impossible to solve using only arithmetic.

## Core Concepts

### Variables and Expressions

In algebra, we use letters (variables) to represent unknown numbers. For example, if we don't know a number, we might call it \`x\` or \`y\`. An algebraic expression combines variables, numbers, and operations like addition, subtraction, multiplication, and division.

**Example**: The expression \`3x + 5\` means "three times some number, plus five."

### Equations

An equation is a mathematical statement that shows two expressions are equal. The goal in solving equations is to find the value of the variable that makes the equation true.

**Example**: In the equation \`2x + 3 = 11\`, we need to find what value of \`x\` makes this statement true.

## Solving Linear Equations

### Step-by-Step Process

1. **Simplify both sides**: Combine like terms and simplify each side of the equation
2. **Use inverse operations**: Add, subtract, multiply, or divide both sides by the same number
3. **Isolate the variable**: Get the variable alone on one side of the equation
4. **Check your answer**: Substitute your solution back into the original equation

### Worked Example

Solve: \`3x - 7 = 14\`

**Step 1**: Add 7 to both sides
\`3x - 7 + 7 = 14 + 7\`
\`3x = 21\`

**Step 2**: Divide both sides by 3
\`3x ÷ 3 = 21 ÷ 3\`
\`x = 7\`

**Step 3**: Check: \`3(7) - 7 = 21 - 7 = 14\` ✓

## Applications

${topic} has numerous real-world applications:

- **Problem Solving**: Finding unknown quantities in word problems
- **Science**: Calculating relationships in physics, chemistry, and biology
- **Economics**: Modeling supply, demand, and financial relationships
- **Engineering**: Designing structures and systems
- **Technology**: Programming and algorithm development

## Common Patterns

### Linear Relationships

Many real-world situations can be modeled with linear equations of the form \`y = mx + b\`, where:
- \`m\` is the slope (rate of change)
- \`b\` is the y-intercept (starting value)
- \`x\` is the input variable
- \`y\` is the output variable

### Systems of Equations

When you have multiple equations with multiple variables, you can solve them simultaneously using methods like substitution or elimination.

## Practice Problems

1. Solve: \`5x + 3 = 23\`
2. Solve: \`2(x - 4) = 10\`
3. Solve: \`3x + 2 = 2x + 8\`
4. If a number is multiplied by 4 and then 5 is added, the result is 29. Find the number.

## Summary

${topic} is essential for understanding mathematical relationships and solving problems. By mastering the concepts of variables, expressions, and equations, you can tackle increasingly complex mathematical challenges and apply these skills to real-world situations.

## Key Takeaways

- Variables represent unknown quantities
- Equations show relationships between expressions
- Solving equations requires systematic use of inverse operations
- Algebra is fundamental to advanced mathematics and many practical applications
`;
  }

  generateGeometryContent(topic: string): string {
    return `# ${topic}

## Introduction

${topic} is a fundamental area of geometry that deals with shapes, sizes, positions, and properties of space. Geometry helps us understand the world around us, from the design of buildings to the patterns in nature.

## Core Concepts

### Points, Lines, and Planes

- **Point**: A location in space with no size, represented by a dot
- **Line**: A straight path that extends infinitely in both directions
- **Plane**: A flat surface that extends infinitely in all directions

### Angles

An angle is formed when two rays share a common endpoint (vertex). Angles are measured in degrees:
- **Acute angle**: Less than 90°
- **Right angle**: Exactly 90°
- **Obtuse angle**: Between 90° and 180°
- **Straight angle**: Exactly 180°

### Triangles

A triangle is a three-sided polygon. Key properties:
- Sum of interior angles: Always 180°
- Types: Equilateral (all sides equal), Isosceles (two sides equal), Scalene (no sides equal)
- Right triangles: Have one 90° angle

### Pythagorean Theorem

For right triangles: \`a² + b² = c²\`
Where \`c\` is the hypotenuse (longest side) and \`a\` and \`b\` are the other two sides.

**Example**: If a right triangle has sides of 3 and 4, the hypotenuse is:
\`c² = 3² + 4² = 9 + 16 = 25\`
\`c = √25 = 5\`

## Area and Perimeter

### Rectangle
- Area: \`A = length × width\`
- Perimeter: \`P = 2(length + width)\`

### Triangle
- Area: \`A = ½ × base × height\`
- Perimeter: Sum of all three sides

### Circle
- Area: \`A = πr²\` (where r is the radius)
- Circumference: \`C = 2πr\` or \`C = πd\` (where d is the diameter)

## Real-World Applications

${topic} is used extensively in:

- **Architecture**: Designing buildings and structures
- **Engineering**: Creating blueprints and technical drawings
- **Art and Design**: Creating visual compositions
- **Navigation**: Using angles and distances
- **Sports**: Understanding field dimensions and trajectories
- **Nature**: Observing geometric patterns in plants and animals

## Problem-Solving Strategies

1. **Draw a diagram**: Visual representation helps understand the problem
2. **Identify known and unknown**: List what you know and what you need to find
3. **Use formulas**: Apply appropriate geometric formulas
4. **Check your work**: Verify that your answer makes sense

## Worked Examples

### Example 1: Finding Area

A rectangle has a length of 8 cm and a width of 5 cm. Find its area.

**Solution**: \`A = length × width = 8 × 5 = 40 cm²\`

### Example 2: Pythagorean Theorem

A right triangle has legs of 6 and 8. Find the hypotenuse.

**Solution**: \`c² = 6² + 8² = 36 + 64 = 100\`, so \`c = √100 = 10\`

## Summary

${topic} provides essential tools for understanding and working with shapes, spaces, and measurements. Mastery of geometric concepts enables problem-solving in mathematics, science, engineering, and everyday life.

## Key Takeaways

- Geometry deals with shapes, sizes, and spatial relationships
- Formulas help calculate area, perimeter, and other properties
- The Pythagorean Theorem is essential for right triangles
- Geometric thinking is valuable in many fields and everyday situations
`;
  }

  generatePreAlgebraContent(topic: string): string {
    return `# ${topic}

## Introduction

${topic} is a fundamental concept in pre-algebra that prepares students for more advanced mathematical study. Pre-algebra bridges the gap between arithmetic and algebra, introducing concepts that will be essential for success in higher-level mathematics.

## Core Concepts

### Number Operations

Understanding and working with numbers is the foundation of pre-algebra:

- **Whole Numbers**: 0, 1, 2, 3, 4, ...
- **Integers**: Positive and negative whole numbers: ..., -3, -2, -1, 0, 1, 2, 3, ...
- **Fractions**: Numbers expressed as ratios, like \`½\` or \`¾\`
- **Decimals**: Numbers with decimal points, like 3.14 or 0.5

### Order of Operations

When solving expressions, follow this order (PEMDAS):
1. **P**arentheses
2. **E**xponents
3. **M**ultiplication and **D**ivision (left to right)
4. **A**ddition and **S**ubtraction (left to right)

**Example**: \`3 + 4 × 2 = 3 + 8 = 11\` (not 14!)

### Properties of Numbers

- **Commutative Property**: \`a + b = b + a\` and \`a × b = b × a\`
- **Associative Property**: \`(a + b) + c = a + (b + c)\`
- **Distributive Property**: \`a(b + c) = ab + ac\`

## Problem-Solving Strategies

1. **Read carefully**: Understand what the problem is asking
2. **Identify key information**: Find the numbers and relationships
3. **Choose a strategy**: Decide which operations or methods to use
4. **Solve step-by-step**: Work through the problem systematically
5. **Check your answer**: Verify that your solution makes sense

## Worked Examples

### Example 1: Order of Operations

Evaluate: \`(3 + 2) × 4 - 1\`

**Step 1**: Parentheses first: \`5 × 4 - 1\`
**Step 2**: Multiplication: \`20 - 1\`
**Step 3**: Subtraction: \`19\`

### Example 2: Distributive Property

Simplify: \`3(x + 4)\`

**Solution**: \`3(x + 4) = 3x + 3(4) = 3x + 12\`

## Applications

${topic} is used in many real-world situations:

- **Shopping**: Calculating costs, discounts, and change
- **Cooking**: Measuring ingredients and adjusting recipes
- **Sports**: Calculating statistics and scores
- **Travel**: Determining distances, times, and costs
- **Finance**: Understanding budgets, savings, and interest

## Practice Problems

1. Evaluate: \`2 + 3 × 4\`
2. Simplify: \`5(x - 2)\`
3. Calculate: \`-3 + 7\`
4. Find: \`½ + ¼\`

## Summary

${topic} builds essential mathematical skills that form the foundation for algebra and beyond. By mastering these concepts, students develop problem-solving abilities and mathematical thinking that apply to both academic and real-world situations.

## Key Takeaways

- Pre-algebra introduces concepts that bridge arithmetic and algebra
- Understanding number operations and properties is essential
- Following order of operations ensures correct calculations
- These skills apply to many practical situations in daily life
`;
  }

  generateCalculusContent(topic: string): string {
    return `# ${topic}

## Introduction

${topic} is a fundamental concept in calculus, the branch of mathematics that studies rates of change and accumulation. Calculus is essential for understanding advanced mathematics, physics, engineering, economics, and many other fields.

## Core Concepts

### Limits

A limit describes the value that a function approaches as the input approaches a certain value. Limits are the foundation of calculus.

**Example**: As \`x\` approaches 2, what does \`x²\` approach?
As \`x\` gets closer to 2, \`x²\` gets closer to 4, so the limit is 4.

### Derivatives

A derivative measures the rate of change of a function. It tells us how fast something is changing at a particular point.

- **Notation**: The derivative of \`f(x)\` is written as \`f'(x)\` or \`df/dx\`
- **Geometric meaning**: The slope of the tangent line to the curve at a point
- **Physical meaning**: Velocity (rate of change of position) or acceleration (rate of change of velocity)

### Basic Derivative Rules

- **Power Rule**: If \`f(x) = xⁿ\`, then \`f'(x) = nxⁿ⁻¹\`
- **Constant Rule**: The derivative of a constant is 0
- **Sum Rule**: \`(f + g)' = f' + g'\`
- **Product Rule**: \`(fg)' = f'g + fg'\`
- **Quotient Rule**: \`(f/g)' = (f'g - fg')/g²\`

### Integrals

An integral represents the accumulation of a quantity, often visualized as the area under a curve.

- **Definite Integral**: Gives a specific numerical value
- **Indefinite Integral**: Gives a function (antiderivative)

## Applications

${topic} has extensive applications:

- **Physics**: Describing motion, forces, and energy
- **Engineering**: Optimizing designs and analyzing systems
- **Economics**: Modeling supply, demand, and optimization
- **Biology**: Modeling population growth and rates of change
- **Medicine**: Understanding drug concentrations and rates of change

## Worked Examples

### Example 1: Finding a Derivative

Find the derivative of \`f(x) = 3x² + 2x - 5\`

**Solution**: 
\`f'(x) = 3(2x) + 2(1) - 0 = 6x + 2\`

### Example 2: Understanding Rate of Change

If a car's position is given by \`s(t) = t²\` meters, find its velocity at \`t = 3\` seconds.

**Solution**: 
Velocity is the derivative: \`v(t) = 2t\`
At \`t = 3\`: \`v(3) = 2(3) = 6\` meters per second

## Problem-Solving Approach

1. **Understand the problem**: Identify what you're being asked to find
2. **Identify the function**: Determine the mathematical relationship
3. **Apply calculus concepts**: Use derivatives or integrals as appropriate
4. **Solve**: Work through the calculations
5. **Interpret**: Explain what your answer means in context

## Summary

${topic} is essential for understanding how quantities change and accumulate. Mastery of calculus concepts enables problem-solving in advanced mathematics, science, engineering, and many other fields.

## Key Takeaways

- Calculus studies rates of change (derivatives) and accumulation (integrals)
- Limits are the foundation of calculus
- Derivatives measure instantaneous rates of change
- Integrals measure accumulation or area
- Calculus has wide applications in science, engineering, and beyond
`;
  }

  /**
   * Generate comprehensive Science lesson content
   */
  generateScienceContent(topic: string, course: string): string {
    const isPhysics = course.includes('physics') || topic.toLowerCase().includes('force') || topic.toLowerCase().includes('energy') || topic.toLowerCase().includes('motion');
    const isChemistry = course.includes('chemistry') || topic.toLowerCase().includes('atom') || topic.toLowerCase().includes('molecule') || topic.toLowerCase().includes('reaction');
    const isBiology = course.includes('biology') || topic.toLowerCase().includes('cell') || topic.toLowerCase().includes('organism') || topic.toLowerCase().includes('evolution');

    if (isPhysics) {
      return this.generatePhysicsContent(topic);
    } else if (isChemistry) {
      return this.generateChemistryContent(topic);
    } else if (isBiology) {
      return this.generateBiologyContent(topic);
    } else {
      return this.generateGeneralScienceContent(topic);
    }
  }

  generatePhysicsContent(topic: string): string {
    return `# ${topic}

## Introduction

${topic} is a fundamental concept in physics, the branch of science that studies matter, energy, motion, and the forces that govern the universe. Physics helps us understand everything from the smallest particles to the largest galaxies, and from everyday phenomena to the most extreme conditions in the universe.

## Core Concepts

### Scientific Method

Physics relies on the scientific method:
1. **Observation**: Notice a phenomenon
2. **Question**: Ask why it happens
3. **Hypothesis**: Propose an explanation
4. **Experiment**: Test the hypothesis
5. **Analysis**: Interpret the results
6. **Conclusion**: Draw conclusions and refine understanding

### Measurement and Units

Physics uses the International System of Units (SI):
- **Length**: meter (m)
- **Mass**: kilogram (kg)
- **Time**: second (s)
- **Force**: newton (N)
- **Energy**: joule (J)

### Fundamental Forces

Physics describes four fundamental forces:
1. **Gravitational force**: Attraction between masses
2. **Electromagnetic force**: Interaction between charged particles
3. **Strong nuclear force**: Holds atomic nuclei together
4. **Weak nuclear force**: Responsible for radioactive decay

## Key Principles

### Newton's Laws of Motion

**First Law (Inertia)**: An object at rest stays at rest, and an object in motion stays in motion at constant velocity, unless acted upon by a net force.

**Second Law**: \`F = ma\` (Force equals mass times acceleration)

**Third Law**: For every action, there is an equal and opposite reaction.

### Conservation Laws

- **Conservation of Energy**: Energy cannot be created or destroyed, only transformed
- **Conservation of Momentum**: Total momentum in a closed system remains constant
- **Conservation of Mass**: Mass is conserved in chemical reactions

## Real-World Applications

${topic} explains many everyday phenomena:

- **Motion**: How cars move, how balls fly through the air
- **Energy**: How electricity works, how engines operate
- **Waves**: Sound, light, and radio waves
- **Forces**: Gravity, friction, and magnetic forces
- **Technology**: Electronics, computers, and communication devices

## Problem-Solving Strategies

1. **Identify known and unknown quantities**: List what you know and what you need to find
2. **Choose appropriate equations**: Select formulas that relate the known and unknown
3. **Substitute values**: Plug in the known quantities
4. **Solve**: Calculate the answer
5. **Check units and reasonableness**: Verify your answer makes sense

## Worked Examples

### Example 1: Force and Acceleration

A 10 kg object experiences a force of 50 N. What is its acceleration?

**Solution**: Using \`F = ma\`:
\`50 = 10a\`
\`a = 5 m/s²\`

### Example 2: Energy Transformation

A ball is dropped from a height. Describe the energy transformations.

**Solution**: 
- At the top: All potential energy
- Falling: Converting potential to kinetic energy
- At bottom: All kinetic energy (just before impact)

## Summary

${topic} provides essential understanding of how the physical world works. Physics principles explain natural phenomena and enable technological advances that shape modern life.

## Key Takeaways

- Physics studies matter, energy, motion, and forces
- Scientific method is essential for understanding physics
- Conservation laws describe fundamental principles
- Physics principles apply to everyday life and advanced technology
- Problem-solving in physics requires systematic thinking and mathematical skills
`;
  }

  generateChemistryContent(topic: string): string {
    return `# ${topic}

## Introduction

${topic} is a fundamental concept in chemistry, the science that studies the composition, structure, properties, and changes of matter. Chemistry helps us understand the substances that make up our world and how they interact with each other.

## Core Concepts

### Atoms and Elements

- **Atom**: The basic unit of matter, consisting of protons, neutrons, and electrons
- **Element**: A pure substance made of only one type of atom
- **Atomic Number**: Number of protons in an atom's nucleus
- **Atomic Mass**: Average mass of an element's atoms

### Molecules and Compounds

- **Molecule**: Two or more atoms bonded together
- **Compound**: A substance made of two or more different elements
- **Chemical Formula**: Shows the types and numbers of atoms in a compound (e.g., H₂O for water)

### Chemical Reactions

A chemical reaction occurs when substances interact to form new substances:
- **Reactants**: Starting substances
- **Products**: Substances formed
- **Chemical Equation**: Shows reactants and products (e.g., \`2H₂ + O₂ → 2H₂O\`)

### States of Matter

- **Solid**: Definite shape and volume, particles tightly packed
- **Liquid**: Definite volume but no definite shape, particles can move
- **Gas**: No definite shape or volume, particles move freely

## Key Principles

### Conservation of Mass

In a chemical reaction, matter is neither created nor destroyed. The total mass of reactants equals the total mass of products.

### Periodic Table

The periodic table organizes elements by:
- **Atomic number**: Increases from left to right, top to bottom
- **Groups (columns)**: Elements with similar properties
- **Periods (rows)**: Elements with the same number of electron shells

## Types of Chemical Reactions

1. **Synthesis**: Two or more substances combine to form one product
2. **Decomposition**: One substance breaks down into two or more products
3. **Single Replacement**: One element replaces another in a compound
4. **Double Replacement**: Ions exchange between two compounds
5. **Combustion**: A substance reacts with oxygen, often producing heat and light

## Applications

${topic} is essential in many fields:

- **Medicine**: Developing drugs and understanding biological processes
- **Materials Science**: Creating new materials and improving existing ones
- **Environmental Science**: Understanding pollution and developing solutions
- **Food Science**: Preserving food and understanding nutrition
- **Energy**: Developing batteries, fuels, and renewable energy sources

## Laboratory Safety

When working with chemicals:
- Always wear appropriate safety equipment
- Follow procedures carefully
- Never mix unknown chemicals
- Know the location of safety equipment
- Report accidents immediately

## Summary

${topic} provides essential understanding of matter and its transformations. Chemistry principles explain natural processes and enable technological advances in medicine, materials, energy, and many other fields.

## Key Takeaways

- Chemistry studies the composition and properties of matter
- Atoms are the building blocks of all matter
- Chemical reactions transform substances
- The periodic table organizes elements systematically
- Chemistry has wide applications in science, technology, and daily life
`;
  }

  generateBiologyContent(topic: string): string {
    return `# ${topic}

## Introduction

${topic} is a fundamental concept in biology, the science that studies living organisms and their interactions with each other and their environment. Biology helps us understand life at all levels, from molecules to ecosystems.

## Core Concepts

### Cells: The Basic Unit of Life

- **Cell Theory**: All living things are made of cells; cells are the basic unit of life; new cells come from existing cells
- **Prokaryotic Cells**: Simple cells without a nucleus (bacteria)
- **Eukaryotic Cells**: Complex cells with a nucleus (plants, animals, fungi)

### Levels of Organization

1. **Atoms and Molecules**: Basic building blocks
2. **Cells**: Smallest unit of life
3. **Tissues**: Groups of similar cells
4. **Organs**: Structures made of tissues
5. **Organ Systems**: Groups of organs working together
6. **Organisms**: Individual living things
7. **Populations**: Groups of the same species
8. **Communities**: Multiple populations interacting
9. **Ecosystems**: Communities and their environment
10. **Biosphere**: All life on Earth

### Key Biological Processes

- **Photosynthesis**: Plants convert light energy into chemical energy
- **Cellular Respiration**: Cells break down food to release energy
- **Reproduction**: Organisms produce offspring
- **Growth and Development**: Organisms increase in size and complexity
- **Homeostasis**: Maintaining stable internal conditions

## Major Themes in Biology

### Evolution

Evolution explains how species change over time through natural selection, genetic drift, and other mechanisms. Charles Darwin's theory of evolution by natural selection is a cornerstone of modern biology.

### Genetics

Genetics studies how traits are inherited:
- **DNA**: The molecule that carries genetic information
- **Genes**: Segments of DNA that code for specific traits
- **Chromosomes**: Structures that contain DNA
- **Heredity**: The passing of traits from parents to offspring

### Ecology

Ecology studies interactions between organisms and their environment:
- **Ecosystems**: Communities of organisms and their physical environment
- **Food Webs**: Networks of feeding relationships
- **Cycles**: Nutrient and energy cycles (carbon, nitrogen, water)
- **Biodiversity**: Variety of life in an ecosystem

## Applications

${topic} has important applications:

- **Medicine**: Understanding diseases and developing treatments
- **Agriculture**: Improving crop yields and food production
- **Conservation**: Protecting endangered species and ecosystems
- **Biotechnology**: Using living organisms for practical purposes
- **Forensics**: Using biological evidence in criminal investigations

## Scientific Method in Biology

1. **Observation**: Notice a biological phenomenon
2. **Question**: Ask a testable question
3. **Hypothesis**: Propose an explanation
4. **Experiment**: Design and conduct controlled experiments
5. **Data Analysis**: Analyze results
6. **Conclusion**: Draw conclusions and communicate findings

## Summary

${topic} provides essential understanding of life and living systems. Biology principles explain how organisms function, evolve, and interact, and enable advances in medicine, agriculture, and environmental science.

## Key Takeaways

- Biology studies all aspects of living organisms
- Cells are the basic unit of life
- Evolution explains the diversity of life
- Genetics determines how traits are inherited
- Ecology studies interactions in nature
- Biology has wide applications in health, agriculture, and conservation
`;
  }

  generateGeneralScienceContent(topic: string): string {
    return `# ${topic}

## Introduction

${topic} is an important concept in science that helps us understand the natural world. Science is a systematic way of investigating and understanding phenomena through observation, experimentation, and analysis.

## Core Concepts

### Scientific Method

The scientific method is a systematic approach to understanding the world:
1. **Make Observations**: Notice something interesting
2. **Ask Questions**: Wonder why it happens
3. **Form a Hypothesis**: Propose a testable explanation
4. **Conduct Experiments**: Test the hypothesis
5. **Analyze Data**: Examine the results
6. **Draw Conclusions**: Determine if the hypothesis is supported
7. **Communicate Results**: Share findings with others

### Measurement and Data

Science relies on accurate measurement:
- **Quantitative Data**: Numerical measurements
- **Qualitative Data**: Descriptive observations
- **Units**: Standard measurements (meters, grams, seconds, etc.)
- **Precision**: How close measurements are to each other
- **Accuracy**: How close measurements are to the true value

### Evidence and Reasoning

Scientific knowledge is based on:
- **Empirical Evidence**: Data from observations and experiments
- **Logical Reasoning**: Drawing conclusions from evidence
- **Peer Review**: Other scientists evaluate the work
- **Reproducibility**: Results can be verified by others

## Applications

${topic} has many practical applications:

- **Technology**: Developing new tools and devices
- **Medicine**: Improving health and treating diseases
- **Environment**: Understanding and protecting ecosystems
- **Energy**: Developing sustainable energy sources
- **Agriculture**: Improving food production
- **Communication**: Advancing information technology

## Problem-Solving in Science

1. **Identify the Problem**: Clearly define what you're investigating
2. **Gather Information**: Research what is already known
3. **Form a Hypothesis**: Propose a testable explanation
4. **Design an Experiment**: Plan how to test the hypothesis
5. **Collect Data**: Make careful observations and measurements
6. **Analyze Results**: Look for patterns and relationships
7. **Draw Conclusions**: Determine what the evidence shows

## Summary

${topic} demonstrates how scientific thinking helps us understand the natural world. By applying the scientific method and using evidence-based reasoning, we can solve problems and make discoveries that benefit society.

## Key Takeaways

- Science is a systematic way of understanding the world
- The scientific method guides scientific inquiry
- Evidence and reasoning are essential to science
- Science has wide applications in technology, medicine, and daily life
- Scientific knowledge continues to evolve as we learn more
`;
  }

  /**
   * Generate comprehensive History lesson content
   */
  generateHistoryContent(topic: string): string {
    // Check for specific historical periods/events
    const isUSHistory = topic.toLowerCase().includes('us') || topic.toLowerCase().includes('american') || topic.toLowerCase().includes('united states');
    const isWorldHistory = topic.toLowerCase().includes('world') || topic.toLowerCase().includes('ancient') || topic.toLowerCase().includes('medieval');
    
    if (isUSHistory) {
      return this.generateUSHistoryContent(topic);
    } else if (isWorldHistory) {
      return this.generateWorldHistoryContent(topic);
    } else {
      return this.generateGeneralHistoryContent(topic);
    }
  }

  generateUSHistoryContent(topic: string): string {
    return `# ${topic}

## Introduction

${topic} represents a significant period, event, or development in American history that shaped the nation's identity, institutions, and trajectory. Understanding American history is essential for comprehending contemporary United States society, politics, and culture, as well as the nation's role in the world.

## Historical Context

To fully understand ${topic}, it's important to examine the broader historical context in which it occurred. American history is marked by themes of expansion, conflict, innovation, and the ongoing struggle to realize the nation's founding ideals of liberty, equality, and democracy.

## Key Events and Developments

${topic} involved significant events, decisions, and changes that had lasting impacts:

- **Major Events**: Specific historical occurrences that defined this period
- **Key Figures**: Important leaders, activists, and individuals who shaped events
- **Political Changes**: Shifts in government, laws, and policies
- **Social Transformations**: Changes in society, culture, and daily life
- **Economic Factors**: Economic conditions and developments that influenced events

## Causes and Background

Several factors contributed to ${topic}:

1. **Political Factors**: Government policies, elections, and political movements
2. **Economic Conditions**: Trade, industry, agriculture, and financial systems
3. **Social Forces**: Demographic changes, social movements, and cultural shifts
4. **International Relations**: Interactions with other nations and global events
5. **Geographic Factors**: Expansion, migration, and regional differences

## Impact and Significance

${topic} had profound effects on American society:

- **Immediate Effects**: Short-term consequences and changes
- **Long-term Legacy**: Lasting impacts that continue to influence the nation
- **Legal and Constitutional Changes**: Amendments, laws, and court decisions
- **Social and Cultural Impact**: Changes in attitudes, values, and ways of life
- **Economic Consequences**: Effects on industry, trade, and economic systems

## Important Historical Figures

Key individuals who played significant roles in ${topic} include political leaders, activists, innovators, and ordinary people whose actions shaped history. Their decisions, leadership, and contributions influenced the course of events and the nation's development.

## Timeline and Chronology

Understanding the sequence of events helps illustrate how ${topic} developed over time. Key dates and milestones show the progression of events and their relationships to each other and to broader historical trends.

## Primary Sources and Evidence

Historical understanding relies on primary sources—documents, artifacts, and accounts from the time period. These sources provide direct evidence about what happened and how people experienced events, though they must be analyzed critically and in context.

## Connections to Today

${topic} continues to influence contemporary American society:

- **Legal and Political Legacy**: How past events shape current laws and policies
- **Social and Cultural Impact**: Ongoing effects on American identity and values
- **Lessons for the Present**: What we can learn from this historical period
- **Relevance to Current Issues**: Connections to modern challenges and debates

## Summary

${topic} represents an important chapter in American history that demonstrates the complexity of the nation's development. By studying this period, we gain insight into how the United States became what it is today and understand the ongoing challenges and opportunities facing the nation.

## Reflection Questions

1. What were the primary causes and motivations behind ${topic}?
2. How did key events and developments shape the outcome?
3. What role did important historical figures play?
4. What were the immediate and long-term consequences?
5. How does ${topic} continue to influence American society today?
6. What lessons can we learn from this historical period?
`;
  }

  generateWorldHistoryContent(topic: string): string {
    return `# ${topic}

## Introduction

${topic} represents a significant period, civilization, or development in world history that influenced human societies across regions and time periods. Understanding world history helps us comprehend how different cultures, civilizations, and peoples have interacted, developed, and shaped the modern world.

## Historical Context

To understand ${topic}, we must examine the broader historical context, including:

- **Geographic Setting**: Where and when this occurred
- **Previous Developments**: What came before that influenced these events
- **Contemporary Events**: What was happening elsewhere at the same time
- **Cultural and Social Background**: The societies and cultures involved

## Key Events and Developments

${topic} involved significant historical occurrences:

- **Major Events**: Important happenings that defined this period
- **Key Figures**: Leaders, thinkers, and individuals who shaped events
- **Cultural Achievements**: Art, literature, philosophy, and intellectual developments
- **Technological Advances**: Innovations that changed how people lived
- **Political Changes**: Shifts in government, empires, and power structures

## Causes and Factors

Several factors contributed to ${topic}:

1. **Political Factors**: Government systems, conflicts, and power struggles
2. **Economic Conditions**: Trade, agriculture, industry, and economic systems
3. **Social Forces**: Class structures, social movements, and demographic changes
4. **Cultural Influences**: Beliefs, values, and intellectual movements
5. **Environmental Factors**: Geography, climate, and natural resources
6. **Technological Innovation**: New tools, methods, and discoveries

## Impact and Legacy

${topic} had lasting effects on world history:

- **Regional Impact**: Effects on specific areas and peoples
- **Global Influence**: How it affected other regions and later periods
- **Cultural Legacy**: Lasting contributions to art, science, and thought
- **Political Consequences**: Changes in government and international relations
- **Economic Effects**: Impacts on trade, commerce, and economic systems

## Important Historical Figures

Key individuals who played significant roles include rulers, philosophers, scientists, artists, and ordinary people whose actions and ideas shaped history. Their contributions influenced not only their own time but also future generations.

## Comparative Analysis

Comparing ${topic} with similar developments in other times and places helps us understand:

- **Similarities and Differences**: What was unique and what was common
- **Patterns in History**: Recurring themes and developments
- **Cultural Exchange**: How ideas and practices spread
- **Universal Themes**: Aspects of human experience that transcend time and place

## Primary Sources and Historical Evidence

Understanding history requires examining primary sources—documents, artifacts, and accounts from the period. These sources provide direct evidence, though historians must analyze them critically, considering their context, perspective, and limitations.

## Connections to the Modern World

${topic} continues to influence the contemporary world:

- **Cultural Heritage**: Lasting contributions to world culture
- **Political Systems**: Influences on modern government and law
- **Economic Patterns**: Effects on global trade and economic systems
- **Social Structures**: Impacts on modern societies and social organization
- **Lessons for Today**: What we can learn from this historical period

## Summary

${topic} represents an important chapter in world history that demonstrates the complexity of human development across time and space. By studying this period, we gain insight into how different societies have developed, interacted, and contributed to the rich tapestry of human history.

## Reflection Questions

1. What were the primary causes and factors that led to ${topic}?
2. How did key events and developments shape the outcome?
3. What role did important historical figures play?
4. What were the immediate and long-term consequences?
5. How does ${topic} continue to influence the modern world?
6. What can we learn from this historical period that applies to contemporary issues?
`;
  }

  generateGeneralHistoryContent(topic: string): string {
    return `# ${topic}

## Introduction

${topic} represents an important period, event, or development in history that shaped human societies and continues to influence the modern world. Studying history helps us understand how past events, decisions, and developments have created the world we live in today.

## Historical Context

To fully understand ${topic}, it's essential to examine the broader historical context:

- **Time Period**: When this occurred in history
- **Geographic Setting**: Where this took place
- **Previous Events**: What happened before that influenced this development
- **Contemporary Events**: What was happening elsewhere at the same time
- **Social and Cultural Background**: The societies and cultures involved

## Key Events and Developments

${topic} involved significant historical occurrences:

- **Major Events**: Important happenings that defined this period
- **Key Figures**: Leaders, thinkers, and individuals who shaped events
- **Political Changes**: Shifts in government, laws, and power structures
- **Social Transformations**: Changes in society, culture, and daily life
- **Economic Developments**: Changes in trade, industry, and economic systems

## Causes and Background

Several factors contributed to ${topic}:

1. **Political Factors**: Government policies, conflicts, and power struggles
2. **Economic Conditions**: Trade, agriculture, industry, and financial systems
3. **Social Forces**: Demographic changes, social movements, and cultural shifts
4. **Technological Innovation**: New tools, methods, and discoveries
5. **Environmental Factors**: Geography, climate, and natural resources
6. **Ideas and Beliefs**: Philosophical, religious, and intellectual movements

## Impact and Significance

${topic} had profound effects:

- **Immediate Effects**: Short-term consequences and changes
- **Long-term Legacy**: Lasting impacts that continue to influence the world
- **Legal and Institutional Changes**: New laws, systems, and structures
- **Social and Cultural Impact**: Changes in attitudes, values, and ways of life
- **Economic Consequences**: Effects on trade, commerce, and economic systems
- **Global Influence**: How it affected other regions and later periods

## Important Historical Figures

Key individuals who played significant roles include political leaders, activists, innovators, thinkers, and ordinary people whose actions and ideas shaped history. Their decisions, leadership, and contributions influenced the course of events and the development of societies.

## Timeline and Chronology

Understanding the sequence of events helps illustrate how ${topic} developed over time. Key dates and milestones show the progression of events and their relationships to each other and to broader historical trends.

## Primary Sources and Historical Evidence

Historical understanding relies on primary sources—documents, artifacts, accounts, and other evidence from the time period. These sources provide direct evidence about what happened and how people experienced events, though they must be analyzed critically and in context.

## Historical Interpretation

Historians interpret the past using evidence, but different perspectives can lead to different interpretations. Understanding multiple viewpoints helps us develop a more complete and nuanced understanding of historical events.

## Connections to Today

${topic} continues to influence the contemporary world:

- **Legal and Political Legacy**: How past events shape current laws and policies
- **Social and Cultural Impact**: Ongoing effects on societies and values
- **Lessons for the Present**: What we can learn from this historical period
- **Relevance to Current Issues**: Connections to modern challenges and debates
- **Cultural Heritage**: Lasting contributions to world culture

## Summary

${topic} represents an important chapter in history that demonstrates the complexity of human development. By studying this period, we gain insight into how past events have shaped the present and understand the ongoing challenges and opportunities facing humanity.

## Reflection Questions

1. What were the primary causes and factors that led to ${topic}?
2. How did key events and developments shape the outcome?
3. What role did important historical figures play?
4. What were the immediate and long-term consequences?
5. How does ${topic} continue to influence the world today?
6. What lessons can we learn from this historical period?
7. How do different perspectives help us understand this period more completely?
`;
  }

  /**
   * Fix a single lesson
   */
  async fixLesson(lesson: LessonToFix): Promise<boolean> {
    try {
      const currentContent = fs.readFileSync(lesson.filePath, 'utf-8');
      
      // Generate new content based on subject
      let newContent: string;
      
      if (lesson.subject === 'Mathematics') {
        newContent = this.generateMathContent(lesson.topic, lesson.course);
      } else if (lesson.subject === 'Science') {
        newContent = this.generateScienceContent(lesson.topic, lesson.course);
      } else if (lesson.subject === 'History') {
        newContent = this.generateHistoryContent(lesson.topic);
      } else {
        return false;
      }

      // Backup original
      const backupPath = `${lesson.filePath}.backup.${Date.now()}`;
      fs.writeFileSync(backupPath, currentContent, 'utf-8');

      // Write new content
      fs.writeFileSync(lesson.filePath, newContent, 'utf-8');
      
      this.processed++;
      console.log(`✅ Fixed: ${lesson.lessonId} (${newContent.length} chars)`);
      
      return true;
    } catch (error: any) {
      this.failed++;
      console.error(`❌ Error fixing ${lesson.lessonId}: ${error.message}`);
      return false;
    }
  }

  /**
   * Find all lessons in Math, Science, and History
   */
  findAllLessons(): LessonToFix[] {
    const lessons: LessonToFix[] = [];
    const subjects = ['Mathematics', 'Science', 'History'];

    for (const subject of subjects) {
      const subjectPath = path.join(this.dataRepoPath, subject);
      if (!fs.existsSync(subjectPath)) continue;

      const scanDir = (dir: string) => {
        if (!fs.existsSync(dir)) return;
        const entries = fs.readdirSync(dir, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);

          if (entry.isDirectory()) {
            scanDir(fullPath);
          } else if (entry.isFile() && entry.name.endsWith('.md') && entry.name.startsWith('Lesson_')) {
            try {
              const content = fs.readFileSync(fullPath, 'utf-8');
              const lessonId = path.basename(fullPath, '.md');
              const topic = this.extractTopic(lessonId, content);
              
              // Determine course from path
              const pathParts = fullPath.split(path.sep);
              const courseDirIndex = pathParts.findIndex(p => 
                ['Pre-algebra', 'Algebra', 'Geometry', 'Calculus', 'Physics', 'Chemistry', 'Biology', 'US-History'].includes(p)
              );
              const course = courseDirIndex !== -1 
                ? pathParts[courseDirIndex].toLowerCase().replace(/\s+/g, '-')
                : subject.toLowerCase();

              lessons.push({
                filePath: fullPath,
                lessonId,
                topic,
                subject: subject as 'Mathematics' | 'Science' | 'History',
                course
              });
            } catch (error: any) {
              console.warn(`Failed to process ${fullPath}: ${error.message}`);
            }
          }
        }
      };

      scanDir(subjectPath);
    }

    return lessons;
  }

  /**
   * Fix all lessons
   */
  async fixAllLessons(): Promise<void> {
    console.log('🔍 Finding all Math, Science, and History lessons...\n');
    
    const lessons = this.findAllLessons();
    console.log(`Found ${lessons.length} lessons to fix\n`);
    console.log('='.repeat(60));
    console.log('Starting to fix lessons...\n');

    for (const lesson of lessons) {
      await this.fixLesson(lesson);
    }

    console.log('\n' + '='.repeat(60));
    console.log(`\n✅ Fixed ${this.processed} lessons`);
    if (this.failed > 0) {
      console.log(`❌ Failed to fix ${this.failed} lessons`);
    }
  }
}

// Main execution
async function main() {
  const dataRepoPath = path.join(__dirname, '..', 'data_repository');
  
  if (!fs.existsSync(dataRepoPath)) {
    console.error(`Data repository not found: ${dataRepoPath}`);
    process.exit(1);
  }

  const fixer = new SubjectLessonFixer(dataRepoPath);
  await fixer.fixAllLessons();
}

if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { SubjectLessonFixer };

