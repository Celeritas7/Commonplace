# -*- coding: utf-8 -*-
"""Part VIII — Object-Oriented Python."""
from build import src, code, ann, matcher, quiz, mistakes, exercises, recap, tryit_notebook

LESSONS = [

# ───────────────────────────────────────────────────────────── 8.1
dict(
 id="8.1", short="Why objects",
 title="Why objects — the problem they solve",
 sub="You have been using objects since your first string. This lesson is about why you would want to make your own, and when you should not bother.",
 mins="10", meta3="No setup needed",
 next=("Py_Lesson_8_2.html","8.2 Classes and __init__"),
 cobra={
  "s1":"Four variables that always travel together.",
  "s2":"Data, and the things you do with it.",
  "s3":"Same job, twice. Look at the calls.",
  "s4":"Object, or just a function?",
  "s5":"Same kind is not same thing.",
  "s6":"A class with one method is a function in a coat.",
  "s7":"Find the values that travel together.",
  "s8":"Next: writing your first class."
 },

 s1="""<p class="lead">You write a small quiz. It needs the list of questions, the number of the current question, and the score. So every function takes all three, and every function gives back the ones it changed. Then you want two quizzes at once, and now there are six variables.</p>
  <p>Nothing in the program says that these three values belong together. You know it, and you carry it in your head. One day you pass the score of one quiz with the questions of the other, and Python does not mind at all.</p>
  <p>An object is a way to write that knowledge down. It ties the values into one thing with one name, and it keeps the functions that work on them in the same place.</p>""",

 s2="""<p>An object is <strong>data together with the things you can do with it</strong>. You already use them every day:</p>
  <table class="cmp">
    <tr><th>Object</th><th>What it knows</th><th>What it can do</th></tr>
    <tr><td>"bolt"</td><td>its letters</td><td>.upper()</td></tr>
    <tr><td>[3, 1, 2]</td><td>its items</td><td>.append(4)</td></tr>
    <tr><td>Path("a.txt")</td><td>where it is</td><td>.exists()</td></tr>
    <tr><td>Counter()</td><td>its counts</td><td>.most_common()</td></tr>
  </table>
  <p>You never pass the letters of a string to <code>upper</code>. The string has its own letters, so <code>name.upper()</code> is enough. That is the whole idea.</p>
  <p>Two words. A <strong>class</strong> is the plan: it says what every object of that kind knows and can do. An <strong>instance</strong> is one object made from the plan. <code>list</code> is a class, and <code>[3, 1, 2]</code> is an instance of it. There is one plan, and as many instances as you like.</p>""",

 s3="""<p>Here is a tool counter for a workshop, first with a dictionary and functions:</p>
  """ + code("with_functions.py",
  '''<span class="k">def</span> <span class="f">make_stock</span>(<span class="n">name</span>, <span class="n">amount</span>):
    <span class="k">return</span> {<span class="s">"name"</span>: <span class="n">name</span>, <span class="s">"amount"</span>: <span class="n">amount</span>}

<span class="k">def</span> <span class="f">take</span>(<span class="n">stock</span>, <span class="n">n</span>):
    <span class="k">if</span> <span class="n">n</span> &gt; <span class="n">stock</span>[<span class="s">"amount"</span>]:
        <span class="k">raise</span> <span class="f">ValueError</span>(<span class="s">"not enough "</span> + <span class="n">stock</span>[<span class="s">"name"</span>])
    <span class="n">stock</span>[<span class="s">"amount"</span>] -= <span class="n">n</span>

<span class="n">bolts</span> = <span class="f">make_stock</span>(<span class="s">"bolts"</span>, 40)
<span class="f">take</span>(<span class="n">bolts</span>, 15)
<span class="f">print</span>(<span class="n">bolts</span>[<span class="s">"amount"</span>])        <span class="c"># 25</span>'''
  ) + """
  <p>And here is the same thing as a class. Do not worry about the details yet, because 8.2 goes through them one by one. Compare the last three lines.</p>
  """ + code("with_a_class.py",
  '''<span class="k">class</span> <span class="n">Stock</span>:
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">name</span>, <span class="n">amount</span>):
        <span class="n">self</span>.<span class="n">name</span> = <span class="n">name</span>
        <span class="n">self</span>.<span class="n">amount</span> = <span class="n">amount</span>

    <span class="k">def</span> <span class="f">take</span>(<span class="n">self</span>, <span class="n">n</span>):
        <span class="k">if</span> <span class="n">n</span> &gt; <span class="n">self</span>.<span class="n">amount</span>:
            <span class="k">raise</span> <span class="f">ValueError</span>(<span class="s">"not enough "</span> + <span class="n">self</span>.<span class="n">name</span>)
        <span class="n">self</span>.<span class="n">amount</span> -= <span class="n">n</span>

<span class="n">bolts</span> = <span class="f">Stock</span>(<span class="s">"bolts"</span>, 40)
<span class="n">bolts</span>.<span class="f">take</span>(15)
<span class="f">print</span>(<span class="n">bolts</span>.<span class="n">amount</span>)           <span class="c"># 25</span>'''
  ) + """
  """ + ann([
    ("the same","Both do the same work, in about the same number of lines. Objects do not make a small program shorter."),
    ("<code>bolts.take(15)</code>","Reads like a sentence. You cannot hand it the wrong dictionary, because the data is already in there."),
    ("in one place","Everything a stock can do is inside the class. When you wonder where the amount is changed, there is one place to look."),
    ("typing mistakes","<code>stock[&quot;amuont&quot;] = 5</code> quietly makes a new key. A class does not stop every slip of that kind, but there are far fewer places to make one."),
  ]) + """
  """ + src("nb","Your quiz practice in Section 17 goes this way too. <code>QuizBrain</code> keeps the question list, the question number and the score together, so <code>quiz.new_question()</code> needs nothing in the brackets. Lesson 8.5 takes that program further."),

 s4=matcher([
  ("Turn a temperature from Celsius to Fahrenheit.",
   [("a","a class Temperature"),("b","a function"),("c","a dictionary")],"b"),
  ("A game with twenty enemies, each with its own position and health.",
   [("a","forty variables"),("b","one long function"),("c","a class Enemy")],"c"),
  ("Read a settings file once and use the values.",
   [("a","a dictionary"),("b","a class with one method"),("c","global variables")],"a"),
 ]),

 s5=quiz(
  "Two lists with the same numbers. What does this print?",
  code("two_lists.py",
  '''<span class="n">a</span> = [1, 2]
<span class="n">b</span> = [1, 2]

<span class="f">print</span>(<span class="f">type</span>(<span class="n">a</span>) <span class="k">is</span> <span class="f">type</span>(<span class="n">b</span>), <span class="n">a</span> == <span class="n">b</span>, <span class="n">a</span> <span class="k">is</span> <span class="n">b</span>)'''),
  [("a","True True True"),
   ("b","True True False"),
   ("c","False True False")],
  "b",
  "<strong>True True False.</strong> They come from the same class, and they hold equal values, but they are two separate objects. Add a number to <code>a</code> and <code>b</code> does not notice.<p style=\"margin:10px 0 0\">This is what you want from your own classes too. Two quizzes follow the same plan, and each keeps its own score.</p>"),

 s6=mistakes([
  ("🧥","Making a class for everything","If it has <code>__init__</code> and one other method, and you use it once, it wanted to be a function. Most of the scripts you have written are right as they are."),
  ("🎒","Making a class too late","The sign is a group of values that go everywhere together. When the same three names appear in the brackets of four functions, they are asking to be one object."),
  ("📦","Putting unrelated things together","A class called <code>Tools</code> or <code>Helper</code> that holds everything is only a drawer. If you cannot say in one short sentence what one instance <em>is</em>, it should not be a class."),
 ]),

 s7=exercises([
  ("Easy","Use <code>type()</code> on a string, a list, a dictionary, a date and a <code>Counter</code>, and print the results. Then print how many of them are lists, using <code>isinstance(x, list)</code>."),
  ("Medium","Write a bank account with a dictionary and three functions: <code>make_account</code>, <code>pay_in</code> and <code>pay_out</code>. Paying out more than there is must raise <code>ValueError</code>. Make two accounts and show that they do not affect each other."),
  ("Stretch","Take the <code>Stock</code> class from the lesson and add a method <code>put_back(n)</code> and a method <code>is_low()</code> that is true below ten. Try all of it with two different stocks. You are allowed to guess, because the pattern is in front of you."),
 ]),

 s8=recap("What to carry forward",[
  "An object is <b>data together with what you can do with it</b>.",
  "A <b>class</b> is the plan. An <b>instance</b> is one thing made from it.",
  "Strings, lists and paths are objects. You have <b>used them all along</b>.",
  "Values that <b>always travel together</b> are the sign that you want a class.",
  "One job and nothing to remember? Then it is a <b>function</b>.",
 ]),
),

# ───────────────────────────────────────────────────────────── 8.2
dict(
 id="8.2", short="Classes and __init__",
 notebook=("../practice/self_practice_beginner.html","Open your User and Quiz practice"),
 title="Classes, instances, attributes, __init__",
 sub="Five lines make a class. Two of the words in them look strange, and both make sense once you see who fills them in.",
 mins="12", meta3="Uses your own practice code",
 next=("Py_Lesson_8_3.html","8.3 Methods and state"),
 cobra={
  "s1":"You got this right on the second try. Here is why.",
  "s2":"self is the one being made.",
  "s3":"One plan, three parts.",
  "s4":"Which line goes where?",
  "s5":"One list on the plan, not one each.",
  "s6":"You have made two of these already.",
  "s7":"Make a class for something on your desk.",
  "s8":"Next: teaching them to do things."
 },

 s1="""<p class="lead">In your practice set there is a first attempt at a <code>User</code> class that begins with <code>def __init__self(id,name):</code>. The second attempt works. In that line, the main difference is where one bracket goes, and it is worth knowing why.</p>
  <p>Most people learn this line by heart and type it for years. That is a pity, because most of the strange error messages about classes come from it. Something was not given, or one thing too many was given, or a name was not found.</p>
  <p>All of them are easy to read when you know who calls <code>__init__</code>, and what goes into <code>self</code>.</p>""",

 s2="""<p>Here is the smallest useful class:</p>
  """ + code("part.py",
  '''<span class="k">class</span> <span class="n">Part</span>:
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">code</span>, <span class="n">weight</span>):
        <span class="n">self</span>.<span class="n">code</span> = <span class="n">code</span>
        <span class="n">self</span>.<span class="n">weight</span> = <span class="n">weight</span>

<span class="n">bolt</span> = <span class="f">Part</span>(<span class="s">"B-104"</span>, 12.5)
<span class="f">print</span>(<span class="n">bolt</span>.<span class="n">code</span>, <span class="n">bolt</span>.<span class="n">weight</span>)     <span class="c"># B-104 12.5</span>'''
  ) + """
  <p>When you write <code>Part("B-104", 12.5)</code>, Python does three things:</p>
  <ol>
    <li>It makes a new, empty object.</li>
    <li>It calls <code>__init__</code>, with that new object as the first value and yours after it.</li>
    <li>It gives you the finished object, and you give it a name.</li>
  </ol>
  <p>So <code>self</code> is simply <strong>the object that is being filled in</strong>. You never pass it. Python does, and that is why the class has three names in the brackets and you give two values.</p>
  <p><code>self.code = code</code> looks like it says the same thing twice. On the right is the value that came in, and it is gone when the function ends, as in 4.5. On the left is a label on the object, and it stays. A label on an object is called an <strong>attribute</strong>.</p>""",

 s3="""<p>Now with a default, a value that is worked out, and more than one instance:</p>
  """ + code("parts.py",
  '''<span class="k">class</span> <span class="n">Part</span>:
    <span class="n">unit</span> = <span class="s">"g"</span>                                  <span class="c"># on the class, shared</span>

    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">code</span>, <span class="n">weight</span>, <span class="n">tags</span>=<span class="k">None</span>):
        <span class="n">self</span>.<span class="n">code</span> = <span class="n">code</span>.<span class="f">strip</span>().<span class="f">upper</span>()        <span class="c"># tidy it once, here</span>
        <span class="n">self</span>.<span class="n">weight</span> = <span class="f">float</span>(<span class="n">weight</span>)
        <span class="n">self</span>.<span class="n">tags</span> = <span class="n">tags</span> <span class="k">or</span> []                  <span class="c"># a new list each time</span>

<span class="n">parts</span> = [<span class="f">Part</span>(<span class="s">"b-104 "</span>, 12), <span class="f">Part</span>(<span class="s">"n-22"</span>, <span class="s">"3.5"</span>, [<span class="s">"steel"</span>])]
<span class="k">for</span> <span class="n">p</span> <span class="k">in</span> <span class="n">parts</span>:
    <span class="f">print</span>(<span class="n">p</span>.<span class="n">code</span>, <span class="n">p</span>.<span class="n">weight</span>, <span class="n">p</span>.<span class="n">unit</span>, <span class="n">p</span>.<span class="n">tags</span>)
<span class="c"># B-104 12.0 g []</span>
<span class="c"># N-22 3.5 g ['steel']</span>

<span class="n">parts</span>[0].<span class="n">weight</span> = 13                            <span class="c"># change one</span>
<span class="f">print</span>(<span class="n">parts</span>[0].<span class="n">weight</span>, <span class="n">parts</span>[1].<span class="n">weight</span>)         <span class="c"># 13 3.5</span>
<span class="f">print</span>(<span class="f">vars</span>(<span class="n">parts</span>[1]))
<span class="c"># {'code': 'N-22', 'weight': 3.5, 'tags': ['steel']}</span>'''
  ) + """
  """ + ann([
    ("<code>Part</code>","A capital letter and no underscores. Everybody does this, so you can see at once that <code>Part(...)</code> makes an object."),
    ("tidy it here","Whatever comes in, every <code>Part</code> ends up with a clean code and a real number. The rest of the program can trust it."),
    ("<code>tags=None</code>","A list as a default would be shared by every call. It is the trap from 4.2, and it works the same way here."),
    ("<code>unit</code>","Written on the class, not on <code>self</code>. All parts share it. Good for something that is the same for every one."),
    ("<code>vars(p)</code>","Shows all the attributes as a dictionary. It is the quickest way to look inside."),
  ]) + """
  """ + src("nb","Your <code>User</code> class does one more thing worth noticing. The ID and the name come in from outside, but <code>followers</code> and <code>following</code> start at zero and nobody has to pass them. <code>__init__</code> is the place to give every object its starting values, not only the ones from the brackets."),

 s4=matcher([
  ("Make a part.",
   [("a","bolt = Part"),("b","bolt = Part(&quot;B-1&quot;, 12)"),("c","bolt = Part.__init__(&quot;B-1&quot;, 12)")],"b"),
  ("Keep the weight on the object.",
   [("a","weight = weight"),("b","Part.weight = weight"),("c","self.weight = weight")],"c"),
  ("Read the weight of the bolt from outside.",
   [("a","bolt.weight"),("b","self.weight"),("c","weight(bolt)")],"a"),
 ]),

 s5=quiz(
  "Two boxes, one bolt. What does this print?",
  code("shared.py",
  '''<span class="k">class</span> <span class="n">Box</span>:
    <span class="n">items</span> = []

    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">name</span>):
        <span class="n">self</span>.<span class="n">name</span> = <span class="n">name</span>

<span class="n">red</span> = <span class="f">Box</span>(<span class="s">"red"</span>)
<span class="n">blue</span> = <span class="f">Box</span>(<span class="s">"blue"</span>)
<span class="n">red</span>.<span class="n">items</span>.<span class="f">append</span>(<span class="s">"bolt"</span>)
<span class="f">print</span>(<span class="n">blue</span>.<span class="n">items</span>)'''),
  [("a","[]"),
   ("b","['bolt']"),
   ("c","AttributeError")],
  "b",
  "<strong>['bolt'].</strong> The list was written on the class, so there is exactly one, and both boxes point at it. Put something in the red box and it is in the blue one too.<p style=\"margin:10px 0 0\">The rule is short. If each object needs its own, make it in <code>__init__</code>: <code>self.items = []</code>. That line runs once for every new box, so every box gets a new list.</p>"),

 s6=mistakes([
  ("🏗️","Not making an object","In one of your quiz attempts, the line is <code>question_01(1+3,4)</code>. That calls something named <code>question_01</code>, which does not exist, so you get <code>NameError</code>. The class name must be there: <code>question_01 = Quiz(1+3, 4)</code>."),
  ("↩️","Returning something from <code>__init__</code>","The next attempt ends with <code>return q,a</code>. If the names were right, the error would be <code>__init__() should return None</code>. Its job is to fill in the object. Python hands the object over by itself."),
  ("🔍","Two spellings of one attribute","Another attempt stores <code>self.quesion</code>, with the t missing. It works as long as you misspell it everywhere. The day you write <code>question</code>, you get <code>AttributeError: 'Quiz' object has no attribute 'question'</code>. Read that message as a spelling check first."),
 ]),

 s7=exercises([
  ("Easy","Write a class <code>Book</code> with a title, an author and a number of pages. Every new book also starts with <code>current_page</code> at 0. Make two books, change the page of one, and print both."),
  ("Medium","Write a class <code>Contact</code> that takes a name and an email address. Tidy both in <code>__init__</code>: no spaces around them, and the address in small letters. Raise <code>ValueError</code> if there is no <code>@</code> in the address. Try it with a list of three, one of them bad."),
  ("Stretch","Python can write <code>__init__</code> for you. Look at this: <code>from dataclasses import dataclass</code>, then <code>@dataclass</code> on the line above <code>class Part:</code>, and inside it only <code>code: str</code> and <code>weight: float = 0.0</code>. Make two equal parts, print one, and compare them with <code>==</code>. Then do the same with a normal class and note two differences."),
 ]),

 s8=recap("What to carry forward",[
  "<code>Part(...)</code> makes an object and then calls <b>__init__</b> to fill it.",
  "<b>self</b> is the object being worked on. <b>Python passes it</b>, not you.",
  "<code>self.x = x</code> keeps a value. Without <code>self</code> it is <b>gone at the end</b> of the function.",
  "Tidy and check the values in <code>__init__</code>, <b>once</b>.",
  "A list on the class is <b>shared</b>. A list made in <code>__init__</code> is not.",
  "<code>AttributeError</code>? Check the <b>spelling</b> first.",
 ]),
),

# ───────────────────────────────────────────────────────────── 8.3
dict(
 id="8.3", short="Methods and state",
 notebook=("../practice/self_practice_beginner.html","Open your User and Quiz practice"),
 title="Methods and state",
 sub="A method is a function that lives on an object and can remember things between calls. That memory is called state, and looking after it is most of the job.",
 mins="12", meta3="Uses your own practice code",
 next=("Py_Lesson_8_4.html","8.4 Inheritance"),
 cobra={
  "s1":"It takes nothing, but one was given. Who gave it?",
  "s2":"bolts.take(5) is Stock.take(bolts, 5).",
  "s3":"Change the state in one place only.",
  "s4":"Ask it, or tell it?",
  "s5":"No brackets, no call.",
  "s6":"self again. It is nearly always self.",
  "s7":"Build a thermostat.",
  "s8":"Next: a new class from an old one."
 },

 s1="""<p class="lead">Your <code>Quiz</code> class has a method <code>result()</code> with nothing in its brackets. You never called it, so you never saw the message: <code>result() takes 0 positional arguments but 1 was given</code>.</p>
  <p>That sentence confuses everybody. You wrote empty brackets on both sides, and Python says that you gave it something.</p>
  <p>It is right. The thing before the dot was given. Once you see that, methods have no more secrets, and you can start on the interesting part: objects that change over time, and how to stop them from getting into a state that makes no sense.</p>""",

 s2="""<p>These two lines do exactly the same thing:</p>
  """ + code("two_ways.py",
  '''<span class="k">class</span> <span class="n">Stock</span>:
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">amount</span>):
        <span class="n">self</span>.<span class="n">amount</span> = <span class="n">amount</span>

    <span class="k">def</span> <span class="f">take</span>(<span class="n">self</span>, <span class="n">n</span>):
        <span class="n">self</span>.<span class="n">amount</span> -= <span class="n">n</span>

<span class="n">bolts</span> = <span class="f">Stock</span>(40)
<span class="n">bolts</span>.<span class="f">take</span>(5)                 <span class="c"># what you write</span>
<span class="n">Stock</span>.<span class="f">take</span>(<span class="n">bolts</span>, 5)          <span class="c"># what Python does with it</span>
<span class="f">print</span>(<span class="n">bolts</span>.<span class="n">amount</span>)           <span class="c"># 30</span>'''
  ) + """
  <p>The object before the dot becomes <code>self</code>. So every method needs <code>self</code> as its first name, even when it uses nothing else. And inside a method, you reach the object's own things through it: <code>self.amount</code>, never just <code>amount</code>.</p>
  <p>The attributes of an object at one moment are its <strong>state</strong>. A function forgets everything when it ends. An object does not, and so the same call can give a different answer the second time.</p>
  <p>It helps to have two kinds of method and not to mix them. One kind <strong>asks</strong>: it returns something and changes nothing. The other kind <strong>tells</strong>: it changes the state, and usually returns nothing. <code>sorted</code> and <code>sort</code> are the same split.</p>""",

 s3="""<p>A class with both kinds, a rule to protect, and a readable print:</p>
  """ + code("stock.py",
  '''<span class="k">class</span> <span class="n">Stock</span>:
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">name</span>, <span class="n">amount</span>=0):
        <span class="n">self</span>.<span class="n">name</span> = <span class="n">name</span>
        <span class="n">self</span>.<span class="n">amount</span> = 0
        <span class="n">self</span>.<span class="n">log</span> = []
        <span class="n">self</span>.<span class="f">add</span>(<span class="n">amount</span>)                  <span class="c"># use the same check</span>

    <span class="k">def</span> <span class="f">add</span>(<span class="n">self</span>, <span class="n">n</span>):                     <span class="c"># tells</span>
        <span class="k">if</span> <span class="n">n</span> &lt; 0:
            <span class="k">raise</span> <span class="f">ValueError</span>(<span class="s">"use take() to remove"</span>)
        <span class="n">self</span>.<span class="n">amount</span> += <span class="n">n</span>
        <span class="n">self</span>.<span class="n">log</span>.<span class="f">append</span>(<span class="n">n</span>)

    <span class="k">def</span> <span class="f">take</span>(<span class="n">self</span>, <span class="n">n</span>):                    <span class="c"># tells</span>
        <span class="k">if</span> <span class="k">not</span> <span class="n">self</span>.<span class="f">has</span>(<span class="n">n</span>):
            <span class="k">raise</span> <span class="f">ValueError</span>(<span class="n">f</span><span class="s">"only {self.amount} {self.name} left"</span>)
        <span class="n">self</span>.<span class="n">amount</span> -= <span class="n">n</span>
        <span class="n">self</span>.<span class="n">log</span>.<span class="f">append</span>(-<span class="n">n</span>)

    <span class="k">def</span> <span class="f">has</span>(<span class="n">self</span>, <span class="n">n</span>):                     <span class="c"># asks</span>
        <span class="k">return</span> <span class="n">n</span> &lt;= <span class="n">self</span>.<span class="n">amount</span>

    <span class="k">def</span> <span class="f">__repr__</span>(<span class="n">self</span>):                   <span class="c"># how it looks when printed</span>
        <span class="k">return</span> <span class="n">f</span><span class="s">"Stock({self.name!r}, {self.amount})"</span>

<span class="n">bolts</span> = <span class="f">Stock</span>(<span class="s">"bolts"</span>, 40)
<span class="n">bolts</span>.<span class="f">take</span>(15)
<span class="f">print</span>(<span class="n">bolts</span>, <span class="n">bolts</span>.<span class="n">log</span>)       <span class="c"># Stock('bolts', 25) [40, -15]</span>
<span class="f">print</span>(<span class="n">bolts</span>.<span class="f">has</span>(30))          <span class="c"># False</span>'''
  ) + """
  """ + ann([
    ("<code>self.has(n)</code>","One method using another. It needs <code>self.</code> in front, or Python looks for an ordinary function called <code>has</code>."),
    ("the rule","The amount never goes below zero, because there is only one way to take something, and it checks. If other code writes <code>bolts.amount -= 100</code>, the rule is gone. So change the state through methods."),
    ("<code>__repr__</code>","Without it, print shows something like <code>&lt;Stock object at 0x7f&gt;</code>. Return a string from it, and do not print. It pays off the first time you look at a list of twenty objects."),
    ("<code>!r</code>","Asks for the version with quotes, so you can see that the name is a string."),
  ]) + """
  """ + src("nb","The <code>follow</code> method in your <code>User</code> practice changes two objects in one call: <code>user.followers += 1</code> and <code>self.following += 1</code>. That is good design. Following somebody is one event with two effects, and because both lines are in one method, nobody can do half of it."),

 s4=matcher([
  ("Find out if there are 30 left.",
   [("a","bolts.has(30)"),("b","bolts.take(30)"),("c","has(bolts)")],"a"),
  ("Call <code>check</code> from another method of the same class.",
   [("a","check()"),("b","self.check()"),("c","check(self)")],"b"),
  ("Make <code>print(bolts)</code> readable.",
   [("a","def print(self):"),("b","def show():"),("c","def __repr__(self):")],"c"),
 ]),

 s5=quiz(
  "The box is not full. What does this print?",
  code("brackets.py",
  '''<span class="k">class</span> <span class="n">Box</span>:
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>):
        <span class="n">self</span>.<span class="n">items</span> = []

    <span class="k">def</span> <span class="f">is_full</span>(<span class="n">self</span>):
        <span class="k">return</span> <span class="f">len</span>(<span class="n">self</span>.<span class="n">items</span>) &gt;= 3

<span class="n">box</span> = <span class="f">Box</span>()
<span class="k">if</span> <span class="n">box</span>.<span class="n">is_full</span>:
    <span class="f">print</span>(<span class="s">"full"</span>)
<span class="k">else</span>:
    <span class="f">print</span>(<span class="s">"room left"</span>)'''),
  [("a","room left"),
   ("b","full"),
   ("c","TypeError")],
  "b",
  "<strong>full.</strong> There are no brackets after <code>is_full</code>, so it is never called. The <code>if</code> looks at the method itself, and a method is a thing, and things count as true.<p style=\"margin:10px 0 0\">Your quiz program has this one, in <code>while quiz.still_has_questions:</code>. The loop never ends by itself. It runs past the last question and stops with <code>IndexError</code>. The brackets are the whole fix.</p>"),

 s6=mistakes([
  ("🫳","Leaving out <code>self</code> in the brackets","<code>def result():</code> gives <code>takes 0 positional arguments but 1 was given</code>. When the numbers in that message are one apart, look for a missing <code>self</code>."),
  ("🔎","Leaving out <code>self.</code> inside","<code>if question == answer:</code> gives <code>NameError</code>, because inside the method there is no such name. It is on the object: <code>self.question</code>. And <code>amount = 5</code> is worse, because it gives no error. It makes a local name that is forgotten at once."),
  ("🎭","A question that changes something","A method called <code>get_total</code> that also empties the basket will surprise you, because you will call it twice. Somebody will print it to look for a bug, and make a new one."),
 ]),

 s7=exercises([
  ("Easy","Finish your <code>Quiz</code> class. It takes a question and an answer, and has a method <code>result(given)</code> that returns <code>True</code> or <code>False</code>. Make three questions, and try each with a right and a wrong answer."),
  ("Medium","Write a <code>Thermostat</code> with a target of 20. <code>warmer()</code> and <code>cooler()</code> move it by half a degree, but never below 5 or above 30. <code>is_heating(room)</code> says whether the room is colder than the target. Add a <code>__repr__</code>. Call <code>warmer()</code> fifty times and check the limit."),
  ("Stretch","Write a <code>Counter</code>-like class called <code>Tally</code> with <code>add(item)</code>, <code>top(n)</code>, and <code>undo()</code>, which takes back the last thing added. Undoing with nothing left must raise <code>ValueError</code>. Decide which attributes you need before you write any method."),
 ]),

 s8=recap("What to carry forward",[
  "The object before the dot becomes <b>self</b>.",
  "Inside a method, everything on the object needs <b>self.</b> in front.",
  "<b>State</b> is what the object remembers between calls.",
  "A method <b>asks</b> or it <b>tells</b>. Try not to do both.",
  "Change the state <b>through methods</b>, so that the rules hold.",
  "Give every class a <b>__repr__</b>, and do not forget the <b>brackets</b> on a call.",
 ]),
),

# ───────────────────────────────────────────────────────────── 8.4
dict(
 id="8.4", short="Inheritance",
 title="Inheritance and overriding",
 sub="A new class can start from an old one and change only what is different. It is a sharp tool, and half of using it well is knowing when to leave it alone.",
 mins="12", meta3="Builds on lesson 5.2",
 next=("Py_Lesson_8_5.html","8.5 The Quiz app"),
 cobra={
  "s1":"You have done this once: class MyError(Exception).",
  "s2":"Look on the object, then the class, then its parent.",
  "s3":"super() means: do the old part first.",
  "s4":"Is a, or has a?",
  "s5":"self is still the child.",
  "s6":"Do not inherit to save typing.",
  "s7":"Two kinds of question.",
  "s8":"Next: everything together, in your quiz."
 },

 s1="""<p class="lead">You have a class for parts. Now some parts are bought from outside, and those also have a supplier and a price. Everything else about them is the same.</p>
  <p>You could copy the class and add two lines. Then you fix a mistake in one and forget the other. Or you could add the supplier to every part, and leave it empty for most of them, with an <code>if</code> in every method.</p>
  <p>Inheritance is the third way. You say: a bought part <em>is a</em> part, with these differences. You have written one of these before. In 5.2, <code>class MyError(Exception):</code> made a new kind of error, and it could be raised and caught without any code of its own.</p>""",

 s2="""<p>The name in brackets after the class name is the <strong>parent</strong>. The new class is the child, and it has everything the parent has.</p>
  """ + code("child.py",
  '''<span class="k">class</span> <span class="n">Part</span>:
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">code</span>):
        <span class="n">self</span>.<span class="n">code</span> = <span class="n">code</span>

    <span class="k">def</span> <span class="f">label</span>(<span class="n">self</span>):
        <span class="k">return</span> <span class="n">f</span><span class="s">"[{self.code}]"</span>

<span class="k">class</span> <span class="f">BoughtPart</span>(<span class="n">Part</span>):
    <span class="k">def</span> <span class="f">label</span>(<span class="n">self</span>):
        <span class="k">return</span> <span class="n">f</span><span class="s">"[{self.code}] bought"</span>

<span class="f">print</span>(<span class="f">Part</span>(<span class="s">"B-104"</span>).<span class="f">label</span>())           <span class="c"># [B-104]</span>
<span class="f">print</span>(<span class="f">BoughtPart</span>(<span class="s">"X-9"</span>).<span class="f">label</span>())       <span class="c"># [X-9] bought</span>'''
  ) + """
  <p>When you use a name after a dot, Python looks in a fixed order: <strong>on the object, then in its class, then in the parent</strong>, and so on up. It takes the first one it finds.</p>
  <p>That one rule explains everything here. <code>BoughtPart</code> has no <code>__init__</code>, so the parent's is used. It has its own <code>label</code>, so that is found first, and the parent's is never reached. Writing your own version of a parent's method is called <strong>overriding</strong>.</p>""",

 s3="""<p>Usually you do not want to replace the parent's method. You want to add to it. That is what <code>super()</code> is for:</p>
  """ + code("bought.py",
  '''<span class="k">class</span> <span class="n">Part</span>:
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">code</span>, <span class="n">weight</span>):
        <span class="n">self</span>.<span class="n">code</span> = <span class="n">code</span>
        <span class="n">self</span>.<span class="n">weight</span> = <span class="n">weight</span>

    <span class="k">def</span> <span class="f">cost</span>(<span class="n">self</span>):
        <span class="k">return</span> <span class="n">self</span>.<span class="n">weight</span> * 0.02

    <span class="k">def</span> <span class="f">line</span>(<span class="n">self</span>):
        <span class="k">return</span> <span class="n">f</span><span class="s">"{self.code}: {self.cost():.2f}"</span>

<span class="k">class</span> <span class="f">BoughtPart</span>(<span class="n">Part</span>):
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">code</span>, <span class="n">weight</span>, <span class="n">supplier</span>, <span class="n">price</span>):
        <span class="f">super</span>().<span class="f">__init__</span>(<span class="n">code</span>, <span class="n">weight</span>)        <span class="c"># the parent's part first</span>
        <span class="n">self</span>.<span class="n">supplier</span> = <span class="n">supplier</span>
        <span class="n">self</span>.<span class="n">price</span> = <span class="n">price</span>

    <span class="k">def</span> <span class="f">cost</span>(<span class="n">self</span>):                           <span class="c"># replaced</span>
        <span class="k">return</span> <span class="n">self</span>.<span class="n">price</span>

    <span class="k">def</span> <span class="f">line</span>(<span class="n">self</span>):                           <span class="c"># extended</span>
        <span class="k">return</span> <span class="f">super</span>().<span class="f">line</span>() + <span class="n">f</span><span class="s">" from {self.supplier}"</span>

<span class="k">for</span> <span class="n">p</span> <span class="k">in</span> [<span class="f">Part</span>(<span class="s">"B-104"</span>, 50), <span class="f">BoughtPart</span>(<span class="s">"X-9"</span>, 80, <span class="s">"Kato"</span>, 4.5)]:
    <span class="f">print</span>(<span class="n">p</span>.<span class="f">line</span>(), <span class="f">isinstance</span>(<span class="n">p</span>, <span class="n">Part</span>))
<span class="c"># B-104: 1.00 True</span>
<span class="c"># X-9: 4.50 from Kato True</span>'''
  ) + """
  """ + ann([
    ("<code>super().__init__</code>","Runs the parent's <code>__init__</code> on this object. You pass on what it needs, without <code>self</code>. Then you add your own attributes."),
    ("the loop","It does not ask what kind of part it has. It calls <code>line()</code>, and each object does it in its own way. This is the real gain: a third kind of part would not change the loop at all."),
    ("<code>isinstance</code>","True for the class and for all its parents. A bought part is a part."),
  ]) + """
  <p>There is another way to build on a class, and you will need it more often. Give one object to another:</p>
  """ + code("has_a.py",
  '''<span class="k">class</span> <span class="n">Supplier</span>:
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">name</span>, <span class="n">days</span>):
        <span class="n">self</span>.<span class="n">name</span> = <span class="n">name</span>
        <span class="n">self</span>.<span class="n">days</span> = <span class="n">days</span>

<span class="k">class</span> <span class="n">Part</span>:
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">code</span>, <span class="n">supplier</span>=<span class="k">None</span>):
        <span class="n">self</span>.<span class="n">code</span> = <span class="n">code</span>
        <span class="n">self</span>.<span class="n">supplier</span> = <span class="n">supplier</span>        <span class="c"># one object holds another</span>

<span class="n">bolt</span> = <span class="f">Part</span>(<span class="s">"B-104"</span>, <span class="f">Supplier</span>(<span class="s">"Kato"</span>, 14))
<span class="f">print</span>(<span class="n">bolt</span>.<span class="n">supplier</span>.<span class="n">days</span>)               <span class="c"># 14</span>'''
  ) + """
  <p>Say it out loud to choose. A bought part <em>is a</em> part, so inheritance fits. A part <em>has a</em> supplier, so it holds one. A quiz has questions. A car has an engine. Most of the time the answer is has a.</p>
  """ + src("fresh","None of your saved classes uses inheritance, and that is not a gap. Your quiz program is built the has-a way, with a <code>QuizBrain</code> that holds a list of <code>Question</code> objects. You will meet inheritance soon in Part IX, where a window or a game often starts from a class somebody else wrote."),

 s4=matcher([
  ("A true-or-false question, among other kinds of question.",
   [("a","class TrueFalse(Question)"),("b","class Question(TrueFalse)"),("c","self.question = TrueFalse")],"a"),
  ("An order and its customer.",
   [("a","class Order(Customer)"),("b","class Customer(Order)"),("c","self.customer = customer")],"c"),
  ("Keep the parent's result and add to it.",
   [("a","self.line() + more"),("b","super().line() + more"),("c","Part.line + more")],"b"),
 ]),

 s5=quiz(
  "The parent's method calls another method. What does this print?",
  code("who.py",
  '''<span class="k">class</span> <span class="n">Tool</span>:
    <span class="k">def</span> <span class="f">name</span>(<span class="n">self</span>):
        <span class="k">return</span> <span class="s">"tool"</span>

    <span class="k">def</span> <span class="f">hello</span>(<span class="n">self</span>):
        <span class="k">return</span> <span class="s">"I am a "</span> + <span class="n">self</span>.<span class="f">name</span>()

<span class="k">class</span> <span class="f">Saw</span>(<span class="n">Tool</span>):
    <span class="k">def</span> <span class="f">name</span>(<span class="n">self</span>):
        <span class="k">return</span> <span class="s">"saw"</span>

<span class="f">print</span>(<span class="f">Saw</span>().<span class="f">hello</span>())'''),
  [("a","I am a tool"),
   ("b","I am a saw"),
   ("c","AttributeError")],
  "b",
  "<strong>I am a saw.</strong> <code>hello</code> comes from the parent, but <code>self</code> is still the saw. So <code>self.name()</code> starts looking at the saw, and finds its version first.<p style=\"margin:10px 0 0\">This is useful. The parent can hold the general recipe, and each child fills in one step. In the lesson above, the parent's <code>line</code> used the child's <code>cost</code> in the same way.</p>"),

 s6=mistakes([
  ("🕳️","Forgetting <code>super().__init__</code>","If the child has its own <code>__init__</code>, the parent's does not run by itself. The object is made without complaint, and later you get <code>AttributeError: 'BoughtPart' object has no attribute 'code'</code>, far from the real cause."),
  ("🧬","Inheriting to save typing","A <code>Quiz</code> that inherits from <code>list</code> because it contains questions also gets <code>sort</code>, <code>pop</code>, <code>reverse</code> and forty others. All of them can now break your quiz. Put the list inside: <code>self.questions = []</code>."),
  ("🏢","Building a tower","With four levels of classes, you read four files to find out what one line does. One level is normal. Two is a lot. If you are planning a third, try the has-a way first."),
 ]),

 s7=exercises([
  ("Easy","Write <code>Animal</code> with a name and a method <code>speak()</code> that returns three dots. Make <code>Dog</code> and <code>Cat</code>, which override only <code>speak()</code>. Go through a list of all three kinds and print the name and what it says."),
  ("Medium","Write a <code>Question</code> with a text, an answer, and a method <code>check(given)</code> that ignores capital letters and spaces around the word. Then write <code>NumberQuestion(Question)</code>, which accepts <code>7</code>, <code>7.0</code> and <code>&quot; 7 &quot;</code> as the same answer, and says False to a word without crashing."),
  ("Stretch","Write a <code>Report</code> with a method <code>build()</code> that joins <code>header()</code>, <code>body()</code> and <code>footer()</code> with newlines. Make two children that override only <code>body()</code>. Then do the same with no inheritance, by giving <code>Report</code> a body function when you make it. Say which one you would rather read in a year."),
 ]),

 s8=recap("What to carry forward",[
  "<code>class Child(Parent)</code> starts with <b>everything the parent has</b>.",
  "Python looks on the <b>object</b>, then the <b>class</b>, then the <b>parent</b>.",
  "<b>Overriding</b> replaces a method. <code>super()</code> lets you <b>add</b> to it.",
  "Your own <code>__init__</code>? Call <b>super().__init__(...)</b> first.",
  "<b>Is a</b>: inherit. <b>Has a</b>: hold it in an attribute.",
  "When you are not sure, choose <b>has a</b>.",
 ]),
),

# ───────────────────────────────────────────────────────────── 8.5
dict(
 id="8.5", short="The Quiz app",
 notebook=("../practice/self_practice_intermediate_structured.html","Open your own quiz program"),
 title="Project — the Quiz app, refactored into objects",
 sub="You have already written this program. Now you change how it is built and not what it does. That is called refactoring, and it is most of the work on any program that lives longer than a week.",
 mins="15", meta3="Your own program, version two",
 next=("Py_Lesson_9_1.html","9.1 Turtle graphics"),
 cobra={
  "s1":"It works. So why touch it?",
  "s2":"Who knows what? Decide that first.",
  "s3":"The quiz does not print. Watch what that buys you.",
  "s4":"Which class should do it?",
  "s5":"Two quizzes, one list.",
  "s6":"Small steps, and run it after each one.",
  "s7":"Now make it yours.",
  "s8":"Part VIII is done. Next: draw something."
 },

 s1="""<p class="lead">Your quiz has a <code>Question</code> class, a <code>QuizBrain</code> class and twelve questions about slugs, cows and the Moon. It asks, it checks, it counts. So what is there to improve?</p>
  <p>Try to test it. To find out whether the score is right, you must start it, type twelve answers, and count in your head. The missing brackets in <code>while quiz.still_has_questions:</code> only show themselves after the last question, so you find that bug on the thirteenth.</p>
  <p>The reason is that one method does everything. <code>new_question</code> picks the question, prints it, waits for the keyboard, checks the answer, and prints the score. We are going to pull those jobs apart. The person at the keyboard will see no difference, and you will be able to test the whole quiz in a second.</p>""",

 s2="""<p>Before you write anything, decide who knows what. One sentence for each class:</p>
  <table class="cmp">
    <tr><th>Class</th><th>Knows</th><th>Can do</th></tr>
    <tr><td>Question</td><td>its text and its answer</td><td>check one answer</td></tr>
    <tr><td>Quiz</td><td>the questions, the place, the score</td><td>give the next one, take an answer</td></tr>
    <tr><td>play()</td><td>nothing</td><td>talk to the person</td></tr>
  </table>
  <p>The important line is the last one. <strong>All the <code>print</code> and <code>input</code> calls go into one function</strong>, outside the classes. The classes only work with values. Then the same <code>Quiz</code> can be used from the keyboard, from a window in Part IX, or from a test, and it never knows which.</p>
  <p>Notice also what moved. In your version, <code>QuizBrain</code> compares the answers. But only the question knows what counts as right, so the checking belongs to <code>Question</code>. A good test for where a method goes is to look at whose data it uses.</p>""",

 s3="""<p>First the two classes. There is no <code>print</code> and no <code>input</code> anywhere in them:</p>
  """ + code("quiz.py",
  '''<span class="k">class</span> <span class="n">Question</span>:
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">text</span>, <span class="n">answer</span>):
        <span class="n">self</span>.<span class="n">text</span> = <span class="n">text</span>
        <span class="n">self</span>.<span class="n">answer</span> = <span class="n">answer</span>

    <span class="k">def</span> <span class="f">check</span>(<span class="n">self</span>, <span class="n">given</span>):
        <span class="k">return</span> <span class="n">given</span>.<span class="f">strip</span>().<span class="f">lower</span>() == <span class="n">self</span>.<span class="n">answer</span>.<span class="f">lower</span>()

<span class="k">class</span> <span class="n">Quiz</span>:
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">questions</span>):
        <span class="n">self</span>.<span class="n">questions</span> = <span class="f">list</span>(<span class="n">questions</span>)      <span class="c"># our own copy</span>
        <span class="n">self</span>.<span class="n">number</span> = 0
        <span class="n">self</span>.<span class="n">score</span> = 0

    <span class="k">def</span> <span class="f">has_next</span>(<span class="n">self</span>):
        <span class="k">return</span> <span class="n">self</span>.<span class="n">number</span> &lt; <span class="f">len</span>(<span class="n">self</span>.<span class="n">questions</span>)

    <span class="k">def</span> <span class="f">current</span>(<span class="n">self</span>):
        <span class="k">return</span> <span class="n">self</span>.<span class="n">questions</span>[<span class="n">self</span>.<span class="n">number</span>]

    <span class="k">def</span> <span class="f">give</span>(<span class="n">self</span>, <span class="n">answer</span>):
        <span class="n">right</span> = <span class="n">self</span>.<span class="f">current</span>().<span class="f">check</span>(<span class="n">answer</span>)
        <span class="n">self</span>.<span class="n">score</span> += <span class="n">right</span>                   <span class="c"># True counts as 1</span>
        <span class="n">self</span>.<span class="n">number</span> += 1
        <span class="k">return</span> <span class="n">right</span>

<span class="n">data</span> = [{<span class="s">"text"</span>: <span class="s">"A slug's blood is green."</span>, <span class="s">"answer"</span>: <span class="s">"True"</span>},
        {<span class="s">"text"</span>: <span class="s">"The loudest animal is the African Elephant."</span>,
         <span class="s">"answer"</span>: <span class="s">"False"</span>}]

<span class="n">quiz</span> = <span class="f">Quiz</span>(<span class="f">Question</span>(<span class="n">d</span>[<span class="s">"text"</span>], <span class="n">d</span>[<span class="s">"answer"</span>]) <span class="k">for</span> <span class="n">d</span> <span class="k">in</span> <span class="n">data</span>)
<span class="f">print</span>(<span class="n">quiz</span>.<span class="f">give</span>(<span class="s">" true "</span>), <span class="n">quiz</span>.<span class="f">give</span>(<span class="s">"True"</span>))       <span class="c"># True False</span>
<span class="f">print</span>(<span class="n">quiz</span>.<span class="n">score</span>, <span class="n">quiz</span>.<span class="f">has_next</span>())                  <span class="c"># 1 False</span>'''
  ) + """
  """ + ann([
    ("a test","Look at the last three lines. It plays a whole quiz with no keyboard, and it takes no time. Your version could not do this."),
    ("<code>.check()</code>","The quiz does not look at the answer. It asks the question. If you add a new kind of question later, as in 8.4, this line stays the same."),
    ("<code>+= right</code>","<code>True</code> is 1 and <code>False</code> is 0, so you can add them up. If that feels too clever, an <code>if</code> is just as good."),
  ]) + """
  <p>Now the only part that talks. It goes in the same file, below the classes:</p>
  """ + code("the part that talks",
  '''<span class="k">def</span> <span class="f">play</span>(<span class="n">quiz</span>):
    <span class="k">while</span> <span class="n">quiz</span>.<span class="f">has_next</span>():                    <span class="c"># with brackets</span>
        <span class="n">question</span> = <span class="n">quiz</span>.<span class="f">current</span>()
        <span class="n">given</span> = <span class="f">input</span>(<span class="n">f</span><span class="s">"Q.{quiz.number + 1} {question.text} (True/False): "</span>)
        <span class="k">if</span> <span class="n">quiz</span>.<span class="f">give</span>(<span class="n">given</span>):
            <span class="f">print</span>(<span class="s">"You got it right!"</span>)
        <span class="k">else</span>:
            <span class="f">print</span>(<span class="s">"That's wrong."</span>)
            <span class="f">print</span>(<span class="n">f</span><span class="s">"The correct answer was: {question.answer}."</span>)
        <span class="f">print</span>(<span class="n">f</span><span class="s">"Your score is {quiz.score}/{quiz.number}\\n"</span>)

<span class="k">if</span> <span class="n">__name__</span> == <span class="s">"__main__"</span>:
    <span class="f">play</span>(<span class="f">Quiz</span>(<span class="f">Question</span>(<span class="n">d</span>[<span class="s">"text"</span>], <span class="n">d</span>[<span class="s">"answer"</span>]) <span class="k">for</span> <span class="n">d</span> <span class="k">in</span> <span class="n">data</span>))'''
  ) + """
  """ + src("nb","The names and messages here are from your own <code>QuizBrain</code>. Your failed attempts are worth a look as well. <code>question_bank[i] = ...</code> with an empty list cannot work, because a list does not grow that way, and you fixed it with <code>append</code>. And the earlier ones read from <code>question_data</code> inside the loop, where the current item is in <code>i</code>. Your final version calls it <code>question</code>, and the mistake is gone."),

 s4=matcher([
  ("Decide if <code>&quot;TRUE &quot;</code> counts as right.",
   [("a","Question"),("b","Quiz"),("c","play()")],"a"),
  ("Know that this is question 5 of 12.",
   [("a","Question"),("b","Quiz"),("c","play()")],"b"),
  ("Print a line of stars after each answer.",
   [("a","Question"),("b","Quiz"),("c","play()")],"c"),
 ]),

 s5=quiz(
  "Two quizzes from the same list. What does this print?",
  code("one_bank.py",
  '''<span class="k">class</span> <span class="n">Quiz</span>:
    <span class="k">def</span> <span class="f">__init__</span>(<span class="n">self</span>, <span class="n">questions</span>):
        <span class="n">self</span>.<span class="n">questions</span> = <span class="n">questions</span>

<span class="n">bank</span> = [<span class="s">"Q1"</span>, <span class="s">"Q2"</span>, <span class="s">"Q3"</span>]
<span class="n">first</span> = <span class="f">Quiz</span>(<span class="n">bank</span>)
<span class="n">second</span> = <span class="f">Quiz</span>(<span class="n">bank</span>)

<span class="n">first</span>.<span class="n">questions</span>.<span class="f">pop</span>()
<span class="f">print</span>(<span class="f">len</span>(<span class="n">second</span>.<span class="n">questions</span>))'''),
  [("a","3"),
   ("b","2"),
   ("c","0")],
  "b",
  "<strong>2.</strong> There are two quiz objects, but they were both given the same list. An attribute is a name like any other, and in 1.1 a name was a tag tied to an object. Here are three tags on one list.<p style=\"margin:10px 0 0\">It bites as soon as you add <code>random.shuffle(self.questions)</code>, because that mixes the list for everybody. That is why the version above says <code>list(questions)</code>. It makes a copy, and as a bonus it accepts anything you can loop over.</p>"),

 s6=mistakes([
  ("🪓","Changing everything at once","If you move six things and it breaks, you do not know which one did it. Move one method, run it, then move the next. Commit after each step if you use git. Slow is fast here."),
  ("✨","Adding features while refactoring","Refactoring means the behaviour stays the same. If you also add a timer, you cannot tell whether a difference is a mistake or the new feature. First clean, then add."),
  ("🔄","The words of <code>import</code> in the wrong order","When you split the classes into files, the line is <code>from quiz import Question, Quiz</code>. Four of your attempts have <code>import Question from question_model</code>, which is how JavaScript does it. Python says <code>SyntaxError</code> before a single line runs."),
 ]),

 s7="""<p>Start from the <code>Question</code> and <code>Quiz</code> classes above. Copy them into the box first.</p>
  """ + exercises([
  ("Easy","Add a method <code>percent()</code> to <code>Quiz</code>. It returns the score as a whole percentage of the questions answered so far, and 0 if there are none yet. Test it with a list of answers and no keyboard."),
  ("Medium","Make the quiz remember what went wrong. After a game, <code>quiz.missed</code> is a list of the questions that were answered wrongly, and <code>quiz.retry()</code> returns a new <code>Quiz</code> with only those. Show that a game with two misses gives a second quiz with two questions."),
  ("Stretch","Add <code>ChoiceQuestion(Question)</code> with a list of options. Its <code>check</code> accepts the letter, such as <code>b</code>, or the full text. Give it a <code>prompt()</code> that returns the text with the lettered options below it, and give the plain <code>Question</code> a <code>prompt()</code> too. Mix both kinds in one quiz, without changing <code>Quiz</code> at all."),
 ]),

 s8=recap("What to carry forward",[
  "<b>Refactoring</b> changes how a program is built, not what it does.",
  "Say in <b>one sentence</b> what each class knows, before you write it.",
  "Keep <b>print and input</b> in one place, outside the classes.",
  "Then you can <b>test</b> without a keyboard.",
  "A method belongs to the class <b>whose data it uses</b>.",
  "Copy a list that was given to you, if you are going to <b>change</b> it.",
 ]),
),
]
