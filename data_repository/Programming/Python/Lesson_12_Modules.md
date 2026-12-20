![Landscape photograph of mountains with colors ranging from orange to pink to purple](/apps/image-cdn/v1/f=webp/apps/archive/20250916.165151/resources/0e315175225376efc73df2e7356695054f1aa6b7)

Figure 7.1 credit: modification of work "Lone Pine Sunset", by Romain Guy/Flickr, Public Domain

## Chapter Outline

[7.1 Module basics](7-1-module-basics)

[7.2 Importing names](7-2-importing-names)

[7.3 Top-level code](7-3-top-level-code)

[7.4 The help function](7-4-the-help-function)

[7.5 Finding modules](7-5-finding-modules)

[7.6 Chapter summary](7-6-chapter-summary)

As programs get longer and more complex, organizing the code into modules is helpful. This chapter shows how to define, import, and find new modules. Python's [standard library](https://openstax.org/r/100pythlibrary) provides over 200 [built-in modules](https://openstax.org/r/100200modules). Hundreds of thousands of [other modules](https://openstax.org/r/100pypi) are available online.

A module is a _.py_ file containing function definitions and other statements. The module's name is the file's name without the _.py_ extension at the end. Ex: The following code, written in a file named _greetings.py_, defines a module named `greetings`.

    """Functions that print standard greetings."""

    def hello():
      print("Hello!")
    
    def bye():
      print("Goodbye!")

Technically, every program in this book is a module. But not every module is designed to run like a program. Running _greetings.py_ as a program would accomplish very little. Two functions would be defined, but the functions would never be called. These functions are intended to be called in other modules.