# -*- coding: utf-8 -*-
"""Part VII — Standard Library Toolbox."""
from build import src, code, ann, matcher, quiz, mistakes, exercises, recap, tryit_notebook

LESSONS = [

# ───────────────────────────────────────────────────────────── 7.1
dict(
 id="7.1", short="random",
 notebook=("../fundamentals/01_random_module.html","Open the random module notebook"),
 title="random — and how to make it repeatable",
 sub="A program that behaves differently every time is fun in a game and miserable when you are looking for a bug. One line gives you both: random when you want it, repeatable when you need it.",
 mins="11", meta3="Links to a live notebook",
 next=("Py_Lesson_7_2.html","7.2 math"),
 cobra={
  "s1":"Random is easy. The same random twice is the trick.",
  "s2":"It is a very long list, and the seed picks the page.",
  "s3":"One seed, at the top, once.",
  "s4":"Which pick is it?",
  "s5":"This one catches everybody once.",
  "s6":"Never use it for a password.",
  "s7":"Roll some dice.",
  "s8":"Next: numbers that do not add up."
 },

 s1="""<p class="lead">Your program picks a few parts at random and checks them. Once in thirty runs it crashes. You add a <code>print</code>, run it again, and it works perfectly. The run that crashed is gone, and you cannot get it back.</p>
  <p>Unless you can. Python's random numbers are not truly random. They come from a calculation, and the calculation starts from one number, called the <em>seed</em>. Use the same seed and you get the same numbers, in the same order, on any computer.</p>
  <p>So this lesson has two halves. First, which function picks what. Then how to make a random program behave the same way twice.</p>""",

 s2="""<p>Think of one enormous list of numbers that has been written already. The seed decides where you start reading. If you do not set one, Python picks a starting place for you, and it is different each time.</p>
  <table class="cmp">
    <tr><th>Function</th><th>What it picks</th></tr>
    <tr><td>random()</td><td>a decimal from 0 up to 1</td></tr>
    <tr><td>uniform(10, 20)</td><td>a decimal between two numbers</td></tr>
    <tr><td>randint(1, 6)</td><td>a whole number, and <b>both ends count</b></td></tr>
    <tr><td>choice(items)</td><td>one item</td></tr>
    <tr><td>sample(items, 3)</td><td>three <b>different</b> items</td></tr>
    <tr><td>choices(items, k=3)</td><td>three items, and repeats can happen</td></tr>
    <tr><td>shuffle(items)</td><td>nothing: it mixes your list in place</td></tr>
  </table>
  <p>Look closely at <code>sample</code> and <code>choices</code>. Drawing three winners needs <code>sample</code>, because nobody should win twice. Rolling three dice needs <code>choices</code>, because two sixes are fine.</p>
  """ + src("nb","In your random practice set, Example 2 asks for a decimal between 10 and 20. You wrote <code>random.random(10, 20)</code>. It is a fair guess, but <code>random()</code> takes no arguments and raises <code>TypeError</code>. The one you wanted is <code>uniform</code>."),

 s3="""<p>Set the seed, use it, set it again, and compare.</p>
  """ + code("same_twice.py",
  '''<span class="k">import</span> <span class="n">random</span>

<span class="n">random</span>.<span class="f">seed</span>(7)
<span class="n">first</span> = [<span class="n">random</span>.<span class="f">randint</span>(1, 6) <span class="k">for</span> <span class="n">_</span> <span class="k">in</span> <span class="f">range</span>(5)]

<span class="n">random</span>.<span class="f">seed</span>(7)                    <span class="c"># back to the same place</span>
<span class="n">second</span> = [<span class="n">random</span>.<span class="f">randint</span>(1, 6) <span class="k">for</span> <span class="n">_</span> <span class="k">in</span> <span class="f">range</span>(5)]

<span class="f">print</span>(<span class="n">first</span>)                      <span class="c"># [3, 2, 4, 6, 1]</span>
<span class="f">print</span>(<span class="n">first</span> == <span class="n">second</span>)            <span class="c"># True</span>'''
  ) + """
  """ + ann([
    ("<code>seed(7)</code>","Any number will do. There is nothing special about 7 or 42. Call it once, near the top of the program."),
    ("<code>_</code>","The usual name for a loop variable you do not need, as in 2.3."),
    ("while testing","Set a seed. Every run is the same, so a bug stays where it is while you look for it."),
    ("when finished","Take the seed out, or people will notice that the same person always wins."),
  ]) + """
  <p>In a longer program, other code may use <code>random</code> too, and move your place in the list. Then keep a generator of your own:</p>
  """ + code("draw.py",
  '''<span class="k">import</span> <span class="n">random</span>

<span class="k">def</span> <span class="f">draw</span>(<span class="n">names</span>, <span class="n">k</span>, <span class="n">seed</span>=<span class="k">None</span>):
    <span class="n">rng</span> = <span class="n">random</span>.<span class="f">Random</span>(<span class="n">seed</span>)     <span class="c"># a private generator</span>
    <span class="k">return</span> <span class="n">rng</span>.<span class="f">sample</span>(<span class="n">names</span>, <span class="n">k</span>)

<span class="n">team</span> = [<span class="s">"Aya"</span>, <span class="s">"Ben"</span>, <span class="s">"Chika"</span>, <span class="s">"Dev"</span>, <span class="s">"Emi"</span>]
<span class="f">print</span>(<span class="f">draw</span>(<span class="n">team</span>, 2, <span class="n">seed</span>=3) == <span class="f">draw</span>(<span class="n">team</span>, 2, <span class="n">seed</span>=3))   <span class="c"># True</span>
<span class="f">print</span>(<span class="f">len</span>(<span class="f">draw</span>(<span class="n">team</span>, 2)))                               <span class="c"># 2, different each time</span>'''
  ) + """
  <p>That is a good habit for any function that uses chance. The caller decides whether it is repeatable, and <code>None</code> means surprise me.</p>""",

 s4=matcher([
  ("Draw three winners from a list, and nobody wins twice.",
   [("a","random.choices(names, k=3)"),("b","random.sample(names, 3)"),("c","random.choice(names)")],"b"),
  ("A decimal between 10 and 20.",
   [("a","random.random(10, 20)"),("b","random.randint(10, 20)"),("c","random.uniform(10, 20)")],"c"),
  ("The same numbers on every run.",
   [("a","random.seed(1)"),("b","random.shuffle(1)"),("c","random.random(1)")],"a"),
 ]),

 s5=quiz(
  "The list is mixed and kept. What does this print?",
  code("mixed.py",
  '''<span class="k">import</span> <span class="n">random</span>

<span class="n">cards</span> = [<span class="s">"A"</span>, <span class="s">"K"</span>, <span class="s">"Q"</span>]
<span class="n">cards</span> = <span class="n">random</span>.<span class="f">shuffle</span>(<span class="n">cards</span>)
<span class="f">print</span>(<span class="n">cards</span>)'''),
  [("a","The three cards in some new order."),
   ("b","None"),
   ("c","The three cards in the same order.")],
  "b",
  "<strong>None.</strong> <code>shuffle</code> mixes the list you gave it and returns nothing. Then <code>cards =</code> throws the mixed list away and keeps the nothing.<p style=\"margin:10px 0 0\">You have seen this before. <code>list.sort()</code> in 3.1 works the same way: it changes the list and returns <code>None</code>.</p><p style=\"margin:10px 0 0\">Write <code>random.shuffle(cards)</code> on a line of its own. If you want to keep the original as well, <code>random.sample(cards, len(cards))</code> gives you a mixed copy.</p>"),

 s6=mistakes([
  ("🎯","Using <code>randint</code> to pick a position","<code>randint(0, len(items))</code> includes the last number, and there is no item there. It works most of the time, and then raises <code>IndexError</code>. Use <code>random.choice(items)</code>, which cannot get it wrong. <code>randrange</code> is the one that stops before the end, like <code>range</code>."),
  ("🔐","Making passwords with it","Somebody who sees enough of the numbers can work out the rest. For passwords, tokens and codes use the <code>secrets</code> module: <code>secrets.token_hex(16)</code> or <code>secrets.choice(letters)</code>. It has no seed, on purpose."),
  ("📛","Calling your own file <code>random.py</code>","Then <code>import random</code> imports your file and not Python's, and you get a strange error about <code>randint</code> not existing. The same goes for <code>math.py</code>, <code>csv.py</code> and <code>json.py</code>. Rename the file."),
 ]),

 s7=exercises([
  ("Easy","Set a seed, then roll two dice five times and print each pair with its total. Run it twice and check that nothing changed. Then take the seed out and run it twice more."),
  ("Medium","Roll one die 6000 times and count each face in a dictionary. Print the faces in order with their counts. Each should be somewhere near 1000. Then do it with only 60 rolls, and describe the difference in one sentence."),
  ("Stretch","Write <code>split_teams(names, k, seed=None)</code> that puts people into <code>k</code> random teams of nearly equal size. The list you were given must not change. The same seed must give the same teams. Try it with ten names and three teams."),
 ]),

 s8=recap("What to carry forward",[
  "Random numbers come from a <b>seed</b>. Same seed, same numbers.",
  "<b>Set it while testing</b>, once, at the top. Take it out when you are done.",
  "<code>randint</code> counts <b>both ends</b>. <code>randrange</code> does not.",
  "<code>sample</code> never repeats. <code>choices</code> can.",
  "<code>shuffle</code> <b>changes your list</b> and returns <code>None</code>.",
  "Passwords need <code>secrets</code>, <b>never random</b>.",
 ]),
),

# ───────────────────────────────────────────────────────────── 7.2
dict(
 id="7.2", short="math",
 title="math and numeric edge cases",
 sub="Python is good at arithmetic and honest about its limits. The surprises come from rounding, from angles, and from comparing a number with zero.",
 mins="11", meta3="Builds on lesson 1.2",
 next=("Py_Lesson_7_3.html","7.3 datetime"),
 cobra={
  "s1":"The number is right. Your question was not.",
  "s2":"Four ways to lose a decimal. Pick one.",
  "s3":"Angles go in as radians. Always.",
  "s4":"Up, down, or nearest?",
  "s5":"Half goes to the even side.",
  "s6":"Three quiet ones.",
  "s7":"Drill some holes.",
  "s8":"Next: dates, where months misbehave."
 },

 s1="""<p class="lead">You have 100 parts and boxes of 12. Python says 8.33 boxes. Your order needs a whole number, so you round, and get 8. Four parts stay on the table.</p>
  <p>Nothing was calculated wrongly. The question was how many boxes do I need, and that question rounds up. Rounding to the nearest answers a different one.</p>
  <p>Lesson 1.2 covered the operators, and why <code>0.1 + 0.2</code> is not <code>0.3</code>. This lesson is the next layer: choosing the right way to round, working with angles, and comparing a result with zero.</p>""",

 s2="""<p>There are four ways to get rid of a decimal part. They agree on some numbers, which is why the wrong one can hide for months.</p>
  """ + code("four_ways.py",
  '''<span class="k">import</span> <span class="n">math</span>

<span class="k">for</span> <span class="n">x</span> <span class="k">in</span> [2.3, 2.7, -2.7]:
    <span class="f">print</span>(<span class="n">x</span>, <span class="n">math</span>.<span class="f">floor</span>(<span class="n">x</span>), <span class="n">math</span>.<span class="f">ceil</span>(<span class="n">x</span>), <span class="f">int</span>(<span class="n">x</span>), <span class="f">round</span>(<span class="n">x</span>))

<span class="c">#  2.3   2   3   2   2</span>
<span class="c">#  2.7   2   3   2   3</span>
<span class="c"># -2.7  -3  -2  -2  -3</span>'''
  ) + """
  <table class="cmp">
    <tr><th>Use</th><th>It goes</th><th>Good for</th></tr>
    <tr><td>floor</td><td>down</td><td>how many full boxes</td></tr>
    <tr><td>ceil</td><td>up</td><td>how many boxes to order</td></tr>
    <tr><td>int</td><td>towards zero</td><td>cutting the decimals off</td></tr>
    <tr><td>round</td><td>to the nearest</td><td>showing a result</td></tr>
  </table>
  <p>Ask what the number is <em>for</em> before you pick one. The boxes question is <code>math.ceil(100 / 12)</code>, and the answer is 9.</p>
  """ + src("notes","Your <code>2_Module_Math.py</code> script already covers <code>math.floor</code>, <code>math.ceil</code> and <code>math.sqrt</code>. What is new here is when to use which, and where each one goes wrong."),

 s3="""<p>Six holes, evenly spaced on a circle. This is the classic use of <code>math</code>, and it has the classic trap inside.</p>
  """ + code("bolt_circle.py",
  '''<span class="k">import</span> <span class="n">math</span>

<span class="n">radius</span> = 50
<span class="n">holes</span> = 6

<span class="k">for</span> <span class="n">i</span> <span class="k">in</span> <span class="f">range</span>(<span class="n">holes</span>):
    <span class="n">angle</span> = <span class="n">math</span>.<span class="f">radians</span>(<span class="n">i</span> * 360 / <span class="n">holes</span>)   <span class="c"># degrees to radians</span>
    <span class="n">x</span> = <span class="n">radius</span> * <span class="n">math</span>.<span class="f">cos</span>(<span class="n">angle</span>)
    <span class="n">y</span> = <span class="n">radius</span> * <span class="n">math</span>.<span class="f">sin</span>(<span class="n">angle</span>)
    <span class="f">print</span>(<span class="n">f</span><span class="s">"hole {i + 1}: {x:.2f}, {y:.2f}"</span>)'''
  ) + """
  """ + ann([
    ("<code>radians</code>","<code>sin</code>, <code>cos</code> and <code>tan</code> expect radians. Convert on the way in, and use <code>math.degrees</code> on the way out."),
    ("<code>:.2f</code>","Rounds only what is shown, as in 1.5. The number itself keeps all its digits for the next calculation. Round at the end, not in the middle."),
    ("also useful","<code>math.hypot(x, y)</code> is the straight distance, <code>math.pi</code> is pi, and <code>math.sqrt</code> is the square root."),
  ]) + """
  <p>And two tools for when tiny errors matter:</p>
  """ + code("small_errors.py",
  '''<span class="k">import</span> <span class="n">math</span>
<span class="k">from</span> <span class="n">decimal</span> <span class="k">import</span> <span class="n">Decimal</span>, <span class="n">ROUND_HALF_UP</span>

<span class="n">y</span> = 50 * <span class="n">math</span>.<span class="f">sin</span>(<span class="n">math</span>.<span class="n">pi</span>)
<span class="f">print</span>(<span class="n">y</span>)                                    <span class="c"># 6.123233995736766e-15</span>
<span class="f">print</span>(<span class="n">math</span>.<span class="f">isclose</span>(<span class="n">y</span>, 0))                   <span class="c"># False, surprisingly</span>
<span class="f">print</span>(<span class="n">math</span>.<span class="f">isclose</span>(<span class="n">y</span>, 0, <span class="n">abs_tol</span>=1<span class="n">e</span>-9))     <span class="c"># True</span>

<span class="n">price</span> = <span class="f">Decimal</span>(<span class="s">"2.675"</span>)                    <span class="c"># give it a string</span>
<span class="f">print</span>(<span class="n">price</span>.<span class="f">quantize</span>(<span class="f">Decimal</span>(<span class="s">"0.01"</span>), <span class="n">ROUND_HALF_UP</span>))   <span class="c"># 2.68</span>
<span class="f">print</span>(<span class="f">round</span>(2.675, 2))                      <span class="c"># 2.67</span>'''
  ) + """
  <p>The first result should be zero, and it is, for any real purpose. The <code>e-15</code> means fourteen zeros after the point. When you compare with zero, tell <code>isclose</code> how close is close enough with <code>abs_tol</code>.</p>""",

 s4=matcher([
  ("How many boxes of 12 to order for 100 parts.",
   [("a","round(100 / 12)"),("b","math.floor(100 / 12)"),("c","math.ceil(100 / 12)")],"c"),
  ("The sine of 30 degrees.",
   [("a","math.sin(30)"),("b","math.sin(math.radians(30))"),("c","math.degrees(math.sin(30))")],"b"),
  ("Is a calculated height practically zero?",
   [("a","h == 0"),("b","math.isclose(h, 0)"),("c","math.isclose(h, 0, abs_tol=1e-9)")],"c"),
 ]),

 s5=quiz(
  "School taught you that a half rounds up. What does this print?",
  code("halves.py",
  '''<span class="f">print</span>(<span class="f">round</span>(0.5), <span class="f">round</span>(1.5), <span class="f">round</span>(2.5))'''),
  [("a","1 2 3"),
   ("b","0 2 2"),
   ("c","0 1 2")],
  "b",
  "<strong>0 2 2.</strong> When a number sits exactly in the middle, <code>round</code> goes to the <em>even</em> neighbour. So 0.5 goes to 0, 1.5 goes to 2, and 2.5 goes back to 2.<p style=\"margin:10px 0 0\">There is a reason. If every half went up, a long list of rounded numbers would add up to too much. Going to the even side pushes up half the time and down the other half.</p><p style=\"margin:10px 0 0\">If your job needs halves to go up, as many invoices do, say so with <code>Decimal</code> and <code>ROUND_HALF_UP</code>. Do not try to fix it by adding a little to every number.</p>"),

 s6=mistakes([
  ("📐","Giving <code>sin</code> degrees","<code>math.sin(90)</code> is about 0.89, not 1. There is no error, because 90 radians is a real angle. If a drawing comes out twisted, look here first."),
  ("✂️","Using <code>int()</code> to finish a calculation","<code>int(0.29 * 100)</code> is 28. The multiplication gives a hair under 29, and <code>int</code> cuts off everything after the point. Use <code>round</code> when the result should have been whole already."),
  ("🕳️","Letting <code>nan</code> into your data","<code>float(&quot;nan&quot;)</code> means not a number, and it comes from bad sensor files and empty cells. It is not equal to anything, not even to itself, so <code>x == x</code> is <code>False</code>. One of them turns a whole sum into <code>nan</code>. Test with <code>math.isnan(x)</code>."),
 ]),

 s7=exercises([
  ("Easy","You have 250 parts. For boxes of 6, 12 and 36, print how many boxes to order, and how many places stay empty in the last box."),
  ("Medium","Write <code>bolt_circle(n, radius)</code> that returns a list of positions as tuples, rounded to two places. Print them for 8 holes at radius 40. Then check every one: its distance from the centre should be close to 40. Use <code>math.hypot</code> and choose a sensible <code>abs_tol</code>."),
  ("Stretch","Take the prices <code>0.125</code>, <code>2.675</code> and <code>1.005</code>. Round each to two places with <code>round</code>, and again with <code>Decimal</code> and <code>ROUND_HALF_UP</code>. Print them side by side. Say in one sentence each why the results differ, and why <code>Decimal</code> needs the price as a string."),
 ]),

 s8=recap("What to carry forward",[
  "<b>floor</b> goes down, <b>ceil</b> goes up, <b>int</b> goes towards zero, <b>round</b> goes to the nearest.",
  "Ask what the number is <b>for</b>. Ordering things rounds up.",
  "<code>round</code> sends an exact half to the <b>even</b> side.",
  "Angles are in <b>radians</b>. Convert with <code>math.radians</code>.",
  "Comparing with zero needs <code>abs_tol</code>.",
  "Money uses <code>Decimal</code>, made from a <b>string</b>.",
 ]),
),

# ───────────────────────────────────────────────────────────── 7.3
dict(
 id="7.3", short="datetime",
 title="datetime and time",
 sub="A date looks like a string until you need the day after it. Let Python know it is a date and leap years, weekdays and month ends stop being your problem.",
 mins="13", meta3="No setup needed",
 next=("Py_Lesson_7_4.html","7.4 collections"),
 cobra={
  "s1":"A date is not a string. Stop slicing it.",
  "s2":"Points in time, and the gaps between them.",
  "s3":"P is for parse. F is for format.",
  "s4":"In or out?",
  "s5":"Take one from the other and you get a gap.",
  "s6":"One capital letter, sixty times wrong.",
  "s7":"Count some days.",
  "s8":"Next: counting without the counting code."
 },

 s1="""<p class="lead">A supplier promises a part in 45 days from 31 January. What date is that? You could count on a calendar, remember February, and check whether it is a leap year. Or you could add 45 to a date.</p>
  <p>Dates arrive as text: in file names, in logs, in CSV cells. As long as they stay text, you can only look at them. The moment you turn one into a real date you can compare it, sort it, subtract it, and ask what day of the week it was.</p>
  <p>So nearly all date code has the same three steps. Text in, do the sum, text out.</p>""",

 s2="""<p>Three types from one module, and one difference to keep clear: a point in time, and a length of time.</p>
  <table class="cmp">
    <tr><th>Type</th><th>What it holds</th></tr>
    <tr><td>date</td><td>a day: 2026-01-31</td></tr>
    <tr><td>datetime</td><td>a day and a clock time</td></tr>
    <tr><td>timedelta</td><td>a length: 45 days, or 90 minutes</td></tr>
  </table>
  """ + code("days.py",
  '''<span class="k">from</span> <span class="n">datetime</span> <span class="k">import</span> <span class="n">date</span>, <span class="n">timedelta</span>

<span class="n">start</span> = <span class="f">date</span>(2026, 1, 31)
<span class="n">due</span> = <span class="n">start</span> + <span class="f">timedelta</span>(<span class="n">days</span>=45)

<span class="f">print</span>(<span class="n">due</span>)                    <span class="c"># 2026-03-17</span>
<span class="f">print</span>((<span class="n">due</span> - <span class="n">start</span>).<span class="n">days</span>)     <span class="c"># 45</span>
<span class="f">print</span>(<span class="n">due</span> &gt; <span class="n">start</span>)            <span class="c"># True</span>
<span class="f">print</span>(<span class="n">due</span>.<span class="f">strftime</span>(<span class="s">"%A"</span>))     <span class="c"># Tuesday</span>'''
  ) + """
  <p>A point plus a length gives a point. A point minus a point gives a length. A point plus a point makes no sense, and Python says so with a <code>TypeError</code>.</p>
  <p>For today, use <code>date.today()</code>, or <code>datetime.now()</code> with the clock time.</p>""",

 s3="""<p>Read a log, find how long the job took, and write the answer nicely.</p>
  """ + code("job_time.py",
  '''<span class="k">from</span> <span class="n">datetime</span> <span class="k">import</span> <span class="n">datetime</span>

<span class="n">began</span> = <span class="n">datetime</span>.<span class="f">strptime</span>(<span class="s">"2026/03/05 09:40"</span>, <span class="s">"%Y/%m/%d %H:%M"</span>)
<span class="n">ended</span> = <span class="n">datetime</span>.<span class="f">strptime</span>(<span class="s">"2026/03/05 14:10"</span>, <span class="s">"%Y/%m/%d %H:%M"</span>)

<span class="n">gap</span> = <span class="n">ended</span> - <span class="n">began</span>
<span class="f">print</span>(<span class="n">gap</span>)                                 <span class="c"># 4:30:00</span>
<span class="f">print</span>(<span class="n">gap</span>.<span class="f">total_seconds</span>() / 3600)          <span class="c"># 4.5</span>
<span class="f">print</span>(<span class="n">ended</span>.<span class="f">strftime</span>(<span class="s">"%d %b %Y, %H:%M"</span>))   <span class="c"># 05 Mar 2026, 14:10</span>'''
  ) + """
  """ + ann([
    ("<code>strptime</code>","The <b>p</b> is for <em>parse</em>: text to a date. The second string describes the first one exactly, slashes and spaces included. If they do not match you get <code>ValueError</code>."),
    ("<code>strftime</code>","The <b>f</b> is for <em>format</em>: a date to text, in any shape you like."),
    ("<code>total_seconds()</code>","The whole length in seconds. Divide by 60 for minutes, or by 3600 for hours."),
    ("the letters","<code>%Y</code> year, <code>%m</code> month, <code>%d</code> day, <code>%H</code> hour, <code>%M</code> minute, <code>%S</code> second. The rest are easy to look up."),
  ]) + """
  <p>If the text is already in the form <code>2026-03-05</code>, use <code>date.fromisoformat</code>, with no format string at all. That form is also the best one for file names, because sorting the names sorts the dates.</p>
  """ + src("nb","Every time <code>refresh.bat</code> rebuilds your My Scripts page, it writes a stamp with <code>time.strftime(&quot;%Y-%m-%d %H:%M&quot;)</code>. The letters are the same. The older <code>time</code> module does the job when you only want to print now, and not calculate with it.") + """
  <p>To see how long your own code takes, use <code>time.perf_counter()</code>. It is a stopwatch, not a clock, and it is not disturbed if the PC corrects its time.</p>
  """ + code("stopwatch.py",
  '''<span class="k">import</span> <span class="n">time</span>

<span class="n">t0</span> = <span class="n">time</span>.<span class="f">perf_counter</span>()
<span class="n">total</span> = <span class="f">sum</span>(<span class="f">range</span>(1<span class="n">_000_000</span>))
<span class="f">print</span>(<span class="n">f</span><span class="s">"{time.perf_counter() - t0:.3f} s"</span>)'''
  ),

 s4=matcher([
  ("The text <code>05.03.2026</code> from a file name, to a real date.",
   [("a","d.strftime(&quot;%d.%m.%Y&quot;)"),("b","datetime.strptime(s, &quot;%d.%m.%Y&quot;)"),("c","date.today(s)")],"b"),
  ("Two weeks after a given date.",
   [("a","d + timedelta(weeks=2)"),("b","d + 14"),("c","d.day + 14")],"a"),
  ("How long a loop takes to run.",
   [("a","date.today()"),("b","time.strftime(&quot;%S&quot;)"),("c","time.perf_counter()")],"c"),
 ]),

 s5=quiz(
  "2026 is not a leap year. What does this print?",
  code("gap.py",
  '''<span class="k">from</span> <span class="n">datetime</span> <span class="k">import</span> <span class="n">date</span>

<span class="n">gap</span> = <span class="f">date</span>(2026, 3, 1) - <span class="f">date</span>(2026, 2, 1)
<span class="f">print</span>(<span class="n">gap</span>, <span class="n">gap</span>.<span class="n">days</span>)'''),
  [("a","28 28"),
   ("b","28 days, 0:00:00 28"),
   ("c","1 month 28")],
  "b",
  "<strong>28 days, 0:00:00 28.</strong> Subtracting two dates gives a <code>timedelta</code>, not a number, and that is how one prints itself. The plain number is in <code>gap.days</code>.<p style=\"margin:10px 0 0\">This matters in an <code>if</code>. <code>gap &gt; 14</code> raises <code>TypeError</code>, because a length of time is not a number. Write <code>gap.days &gt; 14</code>, or <code>gap &gt; timedelta(days=14)</code>.</p><p style=\"margin:10px 0 0\">Python never answers in months, because a month is not a fixed length.</p>"),

 s6=mistakes([
  ("🔡","Mixing up <code>%m</code> and <code>%M</code>","Small <code>m</code> is the month and capital <code>M</code> is the minute. Swap them when you write and there is no error, only a file called <code>2026-47-05</code>. If a month is above twelve, this is why."),
  ("📅","Looking for <code>timedelta(months=1)</code>","It does not exist. Months have different lengths, so what is one month after 31 January? Decide what you mean. Usually 30 days is fine. If it is the same day next month, handle the short months yourself, or use the <code>dateutil</code> package."),
  ("🌍","Mixing times with and without a time zone","<code>datetime.now()</code> does not know where it is. A time from the internet usually does. Comparing the two raises <code>TypeError</code>. For anything that leaves your PC, store <code>datetime.now(timezone.utc)</code>, and change it to local time only to show it."),
 ]),

 s7=exercises([
  ("Easy","Put your birthday in a <code>date</code>. Print which day of the week you were born on, how many days old you are today, and the date when you will be, or were, 20,000 days old."),
  ("Medium","Make a list of five log times as text, like <code>2026-03-05 09:40</code>, out of order. Turn them into real times, sort them, and print the gap in minutes between each one and the next. Then print the longest gap."),
  ("Stretch","Write <code>working_days(start, end, holidays=())</code> that counts the days from start to end, both included, without Saturdays, Sundays or holidays. <code>weekday()</code> gives 0 for Monday and 6 for Sunday. Test it on one week where you know the answer."),
 ]),

 s8=recap("What to carry forward",[
  "Turn text into a <b>real date</b> first, then calculate.",
  "<code>strptime</code> <b>parses</b> text. <code>strftime</code> <b>formats</b> it.",
  "Date minus date is a <code>timedelta</code>. Use <code>.days</code> or <code>.total_seconds()</code>.",
  "<code>%m</code> is the <b>month</b>, <code>%M</code> is the <b>minute</b>.",
  "Name files <code>2026-03-05</code>, and they <b>sort by date</b>.",
  "Time your code with <code>time.perf_counter()</code>.",
 ]),
),

# ───────────────────────────────────────────────────────────── 7.4
dict(
 id="7.4", short="collections",
 title="collections — Counter, defaultdict, deque",
 sub="Three containers for three loops you keep writing: count things, group things, and keep the last few. Each one replaces four lines with one.",
 mins="11", meta3="Finishes an exercise from 3.4",
 next=("Py_Lesson_7_5.html","7.5 itertools"),
 cobra={
  "s1":"You have written this loop five times already.",
  "s2":"Count, group, remember the last few.",
  "s3":"They are still dictionaries underneath.",
  "s4":"Count, group or keep?",
  "s5":"Looking is not free here.",
  "s6":"Mind what you feed the Counter.",
  "s7":"Replace some of your own loops.",
  "s8":"Next: every combination, one at a time."
 },

 s1="""<p class="lead">In 3.4 you wrote a word counter: look the word up, use zero if it is new, add one, put it back. It works. You will write it again for file types, for error codes, and for parts per supplier.</p>
  <p>Grouping has the same shape. If the key is new, start an empty list, then append. Forget the first step and you get a <code>KeyError</code>. Keeping only the last ten lines of a log is a third version, with a delete at the front.</p>
  <p>None of this is hard, and all of it is noise. The <code>collections</code> module has a container for each, so your code can say what it wants instead of how.</p>""",

 s2="""<p>Match the job to the container:</p>
  <table class="cmp">
    <tr><th>Container</th><th>The job</th><th>A missing key</th></tr>
    <tr><td>Counter</td><td>how many of each</td><td>counts as 0</td></tr>
    <tr><td>defaultdict</td><td>put things in groups</td><td>makes an empty one</td></tr>
    <tr><td>deque</td><td>add and remove at both ends</td><td>it has no keys, only an order</td></tr>
  </table>
  """ + code("before_after.py",
  '''<span class="k">from</span> <span class="n">collections</span> <span class="k">import</span> <span class="n">Counter</span>

<span class="n">words</span> = [<span class="s">"bolt"</span>, <span class="s">"nut"</span>, <span class="s">"bolt"</span>, <span class="s">"pin"</span>, <span class="s">"bolt"</span>, <span class="s">"nut"</span>]

<span class="n">count</span> = {}                              <span class="c"># the long way</span>
<span class="k">for</span> <span class="n">w</span> <span class="k">in</span> <span class="n">words</span>:
    <span class="n">count</span>[<span class="n">w</span>] = <span class="n">count</span>.<span class="f">get</span>(<span class="n">w</span>, 0) + 1

<span class="f">print</span>(<span class="n">count</span> == <span class="f">Counter</span>(<span class="n">words</span>))          <span class="c"># True</span>
<span class="f">print</span>(<span class="f">Counter</span>(<span class="n">words</span>).<span class="f">most_common</span>(2))    <span class="c"># [('bolt', 3), ('nut', 2)]</span>'''
  ) + """
  <p>A <code>Counter</code> is a dictionary with a few extra abilities, so everything from 3.4 still works on it. That is why the two are equal.</p>""",

 s3="""<p>Group files by ending, then keep the last three lines of a log.</p>
  """ + code("group_and_keep.py",
  '''<span class="k">from</span> <span class="n">collections</span> <span class="k">import</span> <span class="n">defaultdict</span>, <span class="n">deque</span>

<span class="n">files</span> = [<span class="s">"a.pdf"</span>, <span class="s">"b.jpg"</span>, <span class="s">"c.pdf"</span>, <span class="s">"d.txt"</span>]
<span class="n">groups</span> = <span class="f">defaultdict</span>(<span class="n">list</span>)              <span class="c"># a new key starts as []</span>
<span class="k">for</span> <span class="n">name</span> <span class="k">in</span> <span class="n">files</span>:
    <span class="n">ending</span> = <span class="n">name</span>.<span class="f">split</span>(<span class="s">"."</span>)[-1]
    <span class="n">groups</span>[<span class="n">ending</span>].<span class="f">append</span>(<span class="n">name</span>)

<span class="f">print</span>(<span class="f">dict</span>(<span class="n">groups</span>))
<span class="c"># {'pdf': ['a.pdf', 'c.pdf'], 'jpg': ['b.jpg'], 'txt': ['d.txt']}</span>

<span class="n">last</span> = <span class="f">deque</span>(<span class="n">maxlen</span>=3)                  <span class="c"># holds three, never more</span>
<span class="k">for</span> <span class="n">n</span> <span class="k">in</span> <span class="f">range</span>(1, 8):
    <span class="n">last</span>.<span class="f">append</span>(<span class="n">f</span><span class="s">"line {n}"</span>)
<span class="f">print</span>(<span class="f">list</span>(<span class="n">last</span>))                       <span class="c"># ['line 5', 'line 6', 'line 7']</span>'''
  ) + """
  """ + ann([
    ("<code>defaultdict(list)</code>","You hand over the function that makes a new value, <b>without brackets</b>. <code>list</code> gives an empty list and <code>int</code> gives zero."),
    ("<code>dict(groups)</code>","Turns it back into a plain dictionary. Do this before you print it, save it or return it."),
    ("<code>maxlen=3</code>","When the fourth item comes in on the right, the first one falls off on the left. Nothing to delete."),
    ("<code>popleft()</code>","Takes from the front, for a waiting line. <code>appendleft</code> puts something at the front."),
  ]) + """
  <p>Counters can also be added and subtracted. That answers a real question: what is missing?</p>
  """ + code("missing.py",
  '''<span class="k">from</span> <span class="n">collections</span> <span class="k">import</span> <span class="n">Counter</span>

<span class="n">needed</span> = <span class="f">Counter</span>(<span class="n">bolt</span>=8, <span class="n">nut</span>=8, <span class="n">washer</span>=16)
<span class="n">on_hand</span> = <span class="f">Counter</span>(<span class="n">bolt</span>=10, <span class="n">nut</span>=5, <span class="n">washer</span>=12)

<span class="f">print</span>(<span class="n">needed</span> - <span class="n">on_hand</span>)     <span class="c"># Counter({'washer': 4, 'nut': 3})</span>'''
  ) + """
  <p>The bolts are gone from the answer, because there are enough. Subtracting keeps only what is above zero.</p>
  """ + src("fresh","The word counter in the Medium exercise of 3.4 promised you this lesson. If you still have that code in its Run box, put <code>Counter</code> into it and count the lines you can delete."),

 s4=matcher([
  ("Which three error codes appear most often?",
   [("a","Counter"),("b","defaultdict(list)"),("c","deque")],"a"),
  ("All the parts from each supplier, as lists.",
   [("a","Counter"),("b","defaultdict(list)"),("c","deque")],"b"),
  ("The last ten measurements, and nothing older.",
   [("a","defaultdict(int)"),("b","Counter"),("c","deque(maxlen=10)")],"c"),
 ]),

 s5=quiz(
  "The program only looks. What does this print?",
  code("looking.py",
  '''<span class="k">from</span> <span class="n">collections</span> <span class="k">import</span> <span class="n">defaultdict</span>

<span class="n">groups</span> = <span class="f">defaultdict</span>(<span class="n">list</span>)
<span class="k">if</span> <span class="n">groups</span>[<span class="s">"pdf"</span>]:
    <span class="f">print</span>(<span class="s">"found some"</span>)
<span class="f">print</span>(<span class="f">len</span>(<span class="n">groups</span>))'''),
  [("a","0"),
   ("b","1"),
   ("c","It raises KeyError.")],
  "b",
  "<strong>1.</strong> Reading <code>groups[&quot;pdf&quot;]</code> created it. That is what a <code>defaultdict</code> does with a missing key: it makes a new value, stores it, and gives it to you.<p style=\"margin:10px 0 0\">So a few innocent checks can leave you with a dictionary full of empty lists, which then turn up in your report.</p><p style=\"margin:10px 0 0\">To look without creating, use <code>&quot;pdf&quot; in groups</code> or <code>groups.get(&quot;pdf&quot;)</code>. Both behave exactly as on a normal dictionary. A <code>Counter</code> does not have this problem. It answers 0 and stores nothing.</p>"),

 s6=mistakes([
  ("🔤","Counting letters instead of words","<code>Counter(&quot;bolt nut&quot;)</code> counts characters, because looping over a string gives characters. Split it first: <code>Counter(text.split())</code>. The result looks odd at once, so this one is easy to spot."),
  ("🧾","Writing <code>defaultdict(list())</code>","With brackets you pass one finished list, not the way to make one, and Python raises <code>TypeError: first argument must be callable or None</code>. Pass the name alone, as you passed functions in 4.6."),
  ("🐌","Taking from the front of a long list","<code>items.pop(0)</code> has to move every other item one place along. With ten items you will not notice. With a hundred thousand the program crawls. A <code>deque</code> does it at once with <code>popleft()</code>."),
 ]),

 s7=exercises([
  ("Easy","Take a sentence of at least fifteen words. Count the words with a <code>Counter</code>, treating capitals and small letters as the same, and print the three most common. Then ask it for a word that is not there."),
  ("Medium","Make a list of eight parts as tuples of supplier, name and quantity, with three suppliers. Group the names by supplier with <code>defaultdict(list)</code>, and add up the quantity for each supplier with <code>defaultdict(int)</code>. Print both, sorted by supplier."),
  ("Stretch","Write <code>moving_average(values, size)</code> with a <code>deque</code>. For each value, add it, and once the window is full, store the average of what is inside. Test it with <code>[2, 4, 6, 8, 10]</code> and a size of 3. The answer is 4, 6 and 8."),
 ]),

 s8=recap("What to carry forward",[
  "<b>Counter</b> counts. <code>most_common(3)</code> gives the top three.",
  "<b>defaultdict(list)</b> groups, with no check for a new key.",
  "<b>deque(maxlen=n)</b> keeps the last few and forgets the rest.",
  "Reading a missing key in a <code>defaultdict</code> <b>creates it</b>. Use <code>in</code> to look.",
  "Counters <b>subtract</b>: needed minus on hand is what to order.",
  "Turn it into a plain <code>dict</code> <b>before you hand it on</b>.",
 ]),
),

# ───────────────────────────────────────────────────────────── 7.5
dict(
 id="7.5", short="itertools",
 title="itertools — lazy combinatorics",
 sub="Every pair, every combination, every setting tried with every other setting. You could nest the loops. Or you could ask for them by name, and get them one at a time.",
 mins="11", meta3="No setup needed",
 next=("Py_Lesson_7_6.html","7.6 Regular expressions"),
 cobra={
  "s1":"Three nested loops? There is a word for that.",
  "s2":"Does the order matter? Ask that first.",
  "s3":"Nothing is made until you ask for it.",
  "s4":"Which tool makes these?",
  "s5":"One pass. That is all you get.",
  "s6":"Small lists, enormous answers.",
  "s7":"Plan a test, then group a log.",
  "s8":"Next: patterns in text, gently."
 },

 s1="""<p class="lead">You want to test a part at three temperatures, two pressures and two speeds. That is three loops, one inside the other, and the real work sits twelve spaces to the right. Add a fourth setting and you rewrite the whole thing.</p>
  <p>Or say you want every pair of people in a team of six. Two loops, and then a rule so that nobody is paired with themselves, and another so that Aya and Ben is not listed again as Ben and Aya.</p>
  <p>The <code>itertools</code> module has these ready, each with a name that says what it makes. The second half of its idea matters just as much: it makes the results <em>one at a time</em>, so a million combinations do not need a million places in memory.</p>""",

 s2="""<p>Four of them are about combining things. Two questions tell them apart. Do the items come from one list or several? And does the order matter?</p>
  """ + code("four_makers.py",
  '''<span class="k">from</span> <span class="n">itertools</span> <span class="k">import</span> <span class="n">product</span>, <span class="n">combinations</span>, <span class="n">permutations</span>, <span class="n">chain</span>

<span class="f">print</span>(<span class="f">list</span>(<span class="f">product</span>(<span class="s">"AB"</span>, [1, 2])))
<span class="c"># [('A', 1), ('A', 2), ('B', 1), ('B', 2)]</span>

<span class="f">print</span>(<span class="f">list</span>(<span class="f">combinations</span>(<span class="s">"ABC"</span>, 2)))
<span class="c"># [('A', 'B'), ('A', 'C'), ('B', 'C')]</span>

<span class="f">print</span>(<span class="f">len</span>(<span class="f">list</span>(<span class="f">permutations</span>(<span class="s">"ABC"</span>, 2))))   <span class="c"># 6, because BA is not AB</span>
<span class="f">print</span>(<span class="f">list</span>(<span class="f">chain</span>([1, 2], [3])))            <span class="c"># [1, 2, 3]</span>'''
  ) + """
  <table class="cmp">
    <tr><th>Tool</th><th>What it makes</th></tr>
    <tr><td>product</td><td>one from each list, in every way. It replaces nested loops</td></tr>
    <tr><td>combinations</td><td>groups from one list, order ignored</td></tr>
    <tr><td>permutations</td><td>groups from one list, every order counted</td></tr>
    <tr><td>chain</td><td>several lists, one after the other</td></tr>
  </table>
  <p>Notice the <code>list(...)</code> around each one. Without it you do not see the results, only an object that can make them. That is the lazy part.</p>""",

 s3="""<p>The test plan from the start of the lesson, in one loop:</p>
  """ + code("test_plan.py",
  '''<span class="k">from</span> <span class="n">itertools</span> <span class="k">import</span> <span class="n">product</span>

<span class="n">temperatures</span> = [20, 60, 100]
<span class="n">pressures</span> = [1, 5]
<span class="n">speeds</span> = [<span class="s">"slow"</span>, <span class="s">"fast"</span>]

<span class="n">plan</span> = <span class="f">product</span>(<span class="n">temperatures</span>, <span class="n">pressures</span>, <span class="n">speeds</span>)
<span class="k">for</span> <span class="n">number</span>, (<span class="n">temp</span>, <span class="n">bar</span>, <span class="n">speed</span>) <span class="k">in</span> <span class="f">enumerate</span>(<span class="n">plan</span>, 1):
    <span class="f">print</span>(<span class="n">number</span>, <span class="n">temp</span>, <span class="n">bar</span>, <span class="n">speed</span>)        <span class="c"># 12 lines in all</span>'''
  ) + """
  """ + ann([
    ("<code>product</code>","The last list changes fastest, exactly as the innermost loop would. A fourth setting is one more argument, and nothing else moves."),
    ("<code>enumerate</code>","From 2.3, starting at 1. The brackets around the three names unpack the tuple, as in 3.3."),
  ]) + """
  <p>Three more, for walking through data you already have:</p>
  """ + code("walk.py",
  '''<span class="k">from</span> <span class="n">itertools</span> <span class="k">import</span> <span class="n">count</span>, <span class="n">groupby</span>, <span class="n">islice</span>, <span class="n">pairwise</span>

<span class="n">readings</span> = [10, 12, 15, 11]
<span class="f">print</span>([<span class="n">b</span> - <span class="n">a</span> <span class="k">for</span> <span class="n">a</span>, <span class="n">b</span> <span class="k">in</span> <span class="f">pairwise</span>(<span class="n">readings</span>)])    <span class="c"># [2, 3, -4]</span>

<span class="f">print</span>(<span class="f">list</span>(<span class="f">islice</span>(<span class="f">count</span>(100, 5), 4)))            <span class="c"># [100, 105, 110, 115]</span>

<span class="n">log</span> = [<span class="s">"Mon start"</span>, <span class="s">"Mon stop"</span>, <span class="s">"Tue start"</span>]     <span class="c"># already in order</span>
<span class="k">for</span> <span class="n">day</span>, <span class="n">lines</span> <span class="k">in</span> <span class="f">groupby</span>(<span class="n">log</span>, <span class="n">key</span>=<span class="k">lambda</span> <span class="n">s</span>: <span class="n">s</span>[:3]):
    <span class="f">print</span>(<span class="n">day</span>, <span class="f">len</span>(<span class="f">list</span>(<span class="n">lines</span>)))                 <span class="c"># Mon 2, then Tue 1</span>'''
  ) + """
  """ + ann([
    ("<code>pairwise</code>","Each item with the next one. Perfect for changes between readings. It needs Python 3.10 or newer."),
    ("<code>count</code>","Goes on for ever: 100, 105, 110. This is only possible because it is lazy. Never put <code>list()</code> straight around it."),
    ("<code>islice</code>","A slice for things that have no length. Here it takes the first four."),
    ("<code>groupby</code>","Groups neighbours that share a key. Only neighbours, so the data must be in order first."),
  ]) + """
  """ + src("fresh","None of your saved scripts uses <code>itertools</code> yet. The first place you will want it is probably <code>product</code>, the next time you catch yourself writing a third loop inside a second."),

 s4=matcher([
  ("Every pair of players in a league, each pair once.",
   [("a","permutations(players, 2)"),("b","combinations(players, 2)"),("c","product(players, players)")],"b"),
  ("Every size in every colour.",
   [("a","product(sizes, colours)"),("b","chain(sizes, colours)"),("c","combinations(sizes, 2)")],"a"),
  ("Every possible gold, silver and bronze from eight runners.",
   [("a","combinations(runners, 3)"),("b","product(runners, 3)"),("c","permutations(runners, 3)")],"c"),
 ]),

 s5=quiz(
  "Three letters, taken in pairs. What does this print?",
  code("once.py",
  '''<span class="k">from</span> <span class="n">itertools</span> <span class="k">import</span> <span class="n">combinations</span>

<span class="n">pairs</span> = <span class="f">combinations</span>(<span class="s">"ABC"</span>, 2)
<span class="f">print</span>(<span class="f">len</span>(<span class="f">list</span>(<span class="n">pairs</span>)), <span class="f">len</span>(<span class="f">list</span>(<span class="n">pairs</span>)))'''),
  [("a","3 3"),
   ("b","3 0"),
   ("c","6 6")],
  "b",
  "<strong>3 0.</strong> The first <code>list()</code> takes all the pairs. After that the maker is empty, so the second one gets nothing.<p style=\"margin:10px 0 0\">It is the bookmark from 6.1 again. A file can be read through once, and so can everything in <code>itertools</code>. There is no error, only a loop that never runs.</p><p style=\"margin:10px 0 0\">If you need the results more than once, keep them: <code>pairs = list(combinations(&quot;ABC&quot;, 2))</code>. If you only loop over them once, leave the <code>list</code> out and save the memory.</p>"),

 s6=mistakes([
  ("💣","Asking for all of it at once","The numbers grow terribly fast. Ten items have more than three million orders, and fifteen have over a trillion. <code>list(permutations(items))</code> then fills the memory and the PC stops answering. Work out how many there are first: <code>math.perm(10)</code> or <code>math.comb(10, 3)</code>."),
  ("🗃️","Using <code>groupby</code> on unsorted data","It starts a new group every time the key changes, so a mixed list gives you several groups called <code>Mon</code>. Sort by the same key first, or use <code>defaultdict(list)</code> from 7.4, which does not care about order."),
  ("👻","Printing the maker, not the results","<code>print(product(a, b))</code> shows something like <code>&lt;itertools.product object&gt;</code>. Nothing is wrong. It is waiting to be asked. Loop over it, or put <code>list()</code> around it when it is small."),
 ]),

 s7=exercises([
  ("Easy","Four people each shake hands with everyone else once. Print every handshake and how many there are. Then check the number with <code>math.comb</code>."),
  ("Medium","Make a test plan from three materials, two thicknesses and three loads. Print a numbered line for each test, but skip every test where the thinnest material meets the highest load. Print how many tests were planned and how many are left."),
  ("Stretch","Make a list of eight log lines that start with a date, in mixed order. Sort them, group them by date with <code>groupby</code>, and print each date with its number of lines. Then use <code>pairwise</code> on the dates to print the gap in days between one and the next."),
 ]),

 s8=recap("What to carry forward",[
  "<b>product</b> replaces nested loops.",
  "<b>combinations</b> ignores order. <b>permutations</b> counts it.",
  "Results are made <b>one at a time</b>, and you can use them <b>once</b>.",
  "Work out <b>how many</b> there will be before you ask for all of them.",
  "<code>groupby</code> needs <b>sorted</b> data.",
  "<code>pairwise</code> gives each item <b>with the next one</b>.",
 ]),
),

# ───────────────────────────────────────────────────────────── 7.6
dict(
 id="7.6", short="Regular expressions",
 notebook=("../my_scripts/index.html#03_pdf_merge","Find the pattern in your PDF merger"),
 title="re — regular expressions, gently",
 sub="A regular expression describes the shape of a piece of text: a letter, a dash, three digits. Learn ten symbols and you can read most of the ones you will ever meet.",
 mins="14", meta3="Uses two of your own scripts",
 next=("Py_Lesson_7_7.html","7.7 Scripts that behave"),
 cobra={
  "s1":"You know what it looks like. Say that.",
  "s2":"Ten symbols. The rest can wait.",
  "s3":"Brackets are for the part you want to keep.",
  "s4":"Read the pattern out loud.",
  "s5":"Plus is greedy.",
  "s6":"Search first, then check it found something.",
  "s7":"Pull the codes out.",
  "s8":"Next: scripts other people can run."
 },

 s1="""<p class="lead">Somewhere in a long email there are part codes: a letter, a dash, and some digits. You do not know which codes. You only know what they look like.</p>
  <p>String methods cannot help much. <code>find</code> and <code>split</code> look for exact text, and here there is no exact text to look for. What you have is a shape, and a regular expression is a way of writing a shape down.</p>
  <p>They have a bad name because people write long ones and never read them again. Keep them short, and they are the right tool for a small set of jobs: find it, check it, pull it out, change it.</p>""",

 s2="""<p>Most characters in a pattern mean themselves. A few mean a kind of character, or how many.</p>
  <table class="cmp">
    <tr><th>Write</th><th>It matches</th></tr>
    <tr><td>\\d</td><td>one digit</td></tr>
    <tr><td>\\w</td><td>one letter, digit or underscore</td></tr>
    <tr><td>\\s</td><td>one space, tab or newline</td></tr>
    <tr><td>.</td><td>any one character</td></tr>
    <tr><td>[A-C]</td><td>one character from this set</td></tr>
    <tr><td>+</td><td>one or more of the thing before it</td></tr>
    <tr><td>*</td><td>none or more of it</td></tr>
    <tr><td>?</td><td>none or one of it</td></tr>
    <tr><td>{3}</td><td>exactly three of it</td></tr>
    <tr><td>( )</td><td>remember this part</td></tr>
  </table>
  """ + code("find_codes.py",
  '''<span class="k">import</span> <span class="n">re</span>

<span class="n">text</span> = <span class="s">"Send B-104 and N-22, but not the old b-7."</span>

<span class="f">print</span>(<span class="n">re</span>.<span class="f">findall</span>(<span class="n">r</span><span class="s">"[A-Z]-\\d+"</span>, <span class="n">text</span>))     <span class="c"># ['B-104', 'N-22']</span>'''
  ) + """
  <p>Read the pattern from left to right, one piece at a time. One capital letter. A dash. One or more digits. The old code is left out, because its letter is small.</p>
  <p>The <code>r</code> in front makes it a raw string, so Python leaves the backslashes alone. Put it there every time, even when it is not needed.</p>""",

 s3="""<p>Four functions do nearly all the work: <code>search</code>, <code>findall</code>, <code>sub</code> and <code>fullmatch</code>.</p>
  """ + code("scan_name.py",
  '''<span class="k">import</span> <span class="n">re</span>

<span class="n">name</span> = <span class="s">"scan_2026-03-05_final.pdf"</span>

<span class="n">m</span> = <span class="n">re</span>.<span class="f">search</span>(<span class="n">r</span><span class="s">"(\\d{4})-(\\d{2})-(\\d{2})"</span>, <span class="n">name</span>)
<span class="k">if</span> <span class="n">m</span>:
    <span class="f">print</span>(<span class="n">m</span>.<span class="f">group</span>())        <span class="c"># 2026-03-05</span>
    <span class="f">print</span>(<span class="n">m</span>.<span class="f">group</span>(1))       <span class="c"># 2026</span>
    <span class="n">year</span>, <span class="n">month</span>, <span class="n">day</span> = <span class="n">m</span>.<span class="f">groups</span>()
    <span class="f">print</span>(<span class="n">f</span><span class="s">"{day}.{month}.{year}"</span>)          <span class="c"># 05.03.2026</span>

<span class="f">print</span>(<span class="n">re</span>.<span class="f">sub</span>(<span class="n">r</span><span class="s">"\\s+"</span>, <span class="s">" "</span>, <span class="s">"too   many    spaces"</span>))     <span class="c"># too many spaces</span>
<span class="f">print</span>(<span class="f">bool</span>(<span class="n">re</span>.<span class="f">fullmatch</span>(<span class="n">r</span><span class="s">"[A-Z]-\\d+"</span>, <span class="s">"B-104x"</span>)))      <span class="c"># False</span>'''
  ) + """
  """ + ann([
    ("<code>search</code>","Finds the first place that fits, anywhere in the text. It gives a match object, or <code>None</code>."),
    ("<code>group()</code>","The whole match. <code>group(1)</code> is what the first pair of brackets caught, counting from the left."),
    ("<code>sub</code>","Replaces every match. The order is: pattern, new text, old text."),
    ("<code>fullmatch</code>","The whole text must fit, from the first character to the last. This is the one for checking what somebody typed."),
  ]) + """
  <p>Two of your scripts already use this. The first line is from your <code>.bat</code> converter, and the second is from your PDF merger:</p>
  """ + code("from your own scripts",
  '''<span class="k">import</span> <span class="n">re</span>

<span class="f">print</span>(<span class="n">re</span>.<span class="f">sub</span>(<span class="n">r</span><span class="s">"^https://"</span>, <span class="s">"notion://"</span>, <span class="s">"https://notion.so/page"</span>))
<span class="c"># notion://notion.so/page</span>

<span class="f">print</span>(<span class="n">re</span>.<span class="f">split</span>(<span class="n">r</span><span class="s">"(\\d+)"</span>, <span class="s">"Notes (10).pdf"</span>))
<span class="c"># ['Notes (', '10', ').pdf']</span>'''
  ) + """
  <p>The <code>^</code> means the start of the text, so an <code>https://</code> in the middle is left alone. In the second one, the brackets tell <code>split</code> to keep the digits and not throw them away.</p>
  """ + src("nb","That split is how your PDF merger puts <code>Notes (2)</code> before <code>Notes (10)</code>. As plain text, 10 comes first, because the character 1 is before 2. Once the digits are a piece of their own, the script turns them into real numbers and compares those. It is called a natural sort."),

 s4=matcher([
  ("Three digits, a space, then four digits.",
   [("a","\\d+\\s\\d+"),("b","\\d{3}\\s\\d{4}"),("c","\\d3\\s\\d4")],"b"),
  ("Both <code>color</code> and <code>colour</code>.",
   [("a","colou?r"),("b","colou+r"),("c","colo.r")],"a"),
  ("A real dot, as in <code>.pdf</code>.",
   [("a",".pdf"),("b","[pdf]"),("c","\\.pdf")],"c"),
 ]),

 s5=quiz(
  "Two words in quotes. What does this print?",
  code("greedy.py",
  '''<span class="k">import</span> <span class="n">re</span>

<span class="n">text</span> = <span class="s">'use "bolt" or "nut" here'</span>
<span class="f">print</span>(<span class="n">re</span>.<span class="f">findall</span>(<span class="n">r</span><span class="s">'".+"'</span>, <span class="n">text</span>))'''),
  [("a","['&quot;bolt&quot;', '&quot;nut&quot;']"),
   ("b","['&quot;bolt&quot; or &quot;nut&quot;']"),
   ("c","[]")],
  "b",
  "<strong>One long match.</strong> A <code>+</code> takes as much as it can. It starts at the first quote, runs to the end of the line, and comes back only as far as the <em>last</em> quote. Everything between is included.<p style=\"margin:10px 0 0\">This is called greedy, and it is the most common surprise in regular expressions.</p><p style=\"margin:10px 0 0\">Put a question mark after it, <code>&quot;.+?&quot;</code>, and it takes as little as it can, so you get both words. Clearer still is to say what you mean: a quote, then anything that is not a quote, then a quote. That is <code>&quot;[^&quot;]+&quot;</code>.</p>"),

 s6=mistakes([
  ("🫥","Using the match without checking","<code>re.search(...).group()</code> works until one line does not fit. Then <code>search</code> gives <code>None</code>, and you get <code>AttributeError: 'NoneType' object has no attribute 'group'</code>. Store the match, then ask <code>if m:</code>."),
  ("🚪","Using <code>match</code> to check a whole text","<code>re.match</code> only looks at the start, so <code>B-104 or something</code> passes as a part code. To check that all of it fits, use <code>fullmatch</code>. To find it anywhere, use <code>search</code>. You rarely need <code>match</code>."),
  ("🔨","Using a pattern when a method would do","<code>name.endswith(&quot;.pdf&quot;)</code> is clearer than any regular expression, and so is <code>&quot;error&quot; in line</code>. And do not use them to read CSV, JSON or HTML. Those have rules a pattern cannot follow, and a module that can."),
 ]),

 s7=exercises([
  ("Easy","Write three lines of text with at least five part codes in them, such as <code>B-104</code>. Pull them all out with <code>findall</code>, remove the repeats, and print them sorted."),
  ("Medium","Make a list of six file names. Some contain a date like <code>2026-03-05</code> and some do not. For the ones that do, print a new name with the date moved to the front. For the others, print <code>no date</code>. Your program must not crash on either kind."),
  ("Stretch","Write <code>natural_key(name)</code> from memory: split the name at the digits, and turn the digit pieces into numbers. Sort <code>Notes (10).pdf</code>, <code>Notes (2).pdf</code> and <code>Notes (1).pdf</code> with it, and without it. Then compare it with <code>natural_sort_key</code> in your PDF merger."),
 ]),

 s8=recap("What to carry forward",[
  "A pattern describes a <b>shape</b>. Read it one piece at a time.",
  "Always write the pattern as a <b>raw string</b>, with an <code>r</code> in front.",
  "<b>search</b> finds one, <b>findall</b> finds all, <b>sub</b> replaces, <b>fullmatch</b> checks.",
  "Brackets <b>remember</b> a part. Get it with <code>group(1)</code>.",
  "<code>+</code> and <code>*</code> are <b>greedy</b>. A <code>?</code> after them makes them stop early.",
  "Check for <code>None</code> before you use a match.",
 ]),
),

# ───────────────────────────────────────────────────────────── 7.7
dict(
 id="7.7", short="Scripts that behave",
 notebook=("../my_scripts/index.html#03_pdf_merge","See argparse in your PDF merger"),
 title="Scripts that behave: argparse, logging, sys",
 sub="A script for yourself can have the folder name typed into the code. A script for anyone else, or for yourself next year, needs options, a help text and a way to say what went wrong.",
 mins="14", meta3="Uses your own PDF merger",
 next=("Py_Lesson_8_1.html","8.1 Why objects"),
 cobra={
  "s1":"Editing the code is not a user interface.",
  "s2":"Options in, messages out, a number at the end.",
  "s3":"Write the help once. Python prints it.",
  "s4":"How would you call it?",
  "s5":"Quiet by default, loud when asked.",
  "s6":"Zero means it worked.",
  "s7":"Give your script some manners.",
  "s8":"That is Part VII done. Next: objects."
 },

 s1="""<p class="lead">Your image shrinker has <code>new_width = 800</code> near the top. When you need 1200, you open the file, change the number, run it, and change it back. One day you forget to change it back.</p>
  <p>The number is not part of the program. It is a choice, and choices should come from outside. On the command line that looks like <code>python shrink.py photos --width 1200</code>, and the code never changes.</p>
  <p>A script that behaves does three things. It takes its choices as options and explains them. It reports what it is doing, and you can turn that up or down. And when it ends, it tells whoever started it whether it worked.</p>""",

 s2="""<p>One module for each of the three:</p>
  <table class="cmp">
    <tr><th>Module</th><th>Its job</th></tr>
    <tr><td>argparse</td><td>reads the options, checks them, and writes the help text</td></tr>
    <tr><td>logging</td><td>messages with a level, so you can choose how many you see</td></tr>
    <tr><td>sys</td><td>the raw command line, and the exit code</td></tr>
  </table>
  <p>What you type after the script name arrives as a list of strings, in <code>sys.argv</code>. You could take that list apart yourself. <code>argparse</code> does it for you, and gives back an object with proper names and types:</p>
  """ + code("options.py",
  '''<span class="k">import</span> <span class="n">argparse</span>

<span class="n">parser</span> = <span class="n">argparse</span>.<span class="f">ArgumentParser</span>(<span class="n">description</span>=<span class="s">"Shrink the pictures in a folder"</span>)
<span class="n">parser</span>.<span class="f">add_argument</span>(<span class="s">"folder"</span>, <span class="n">help</span>=<span class="s">"where the pictures are"</span>)
<span class="n">parser</span>.<span class="f">add_argument</span>(<span class="s">"--width"</span>, <span class="n">type</span>=<span class="n">int</span>, <span class="n">default</span>=800, <span class="n">help</span>=<span class="s">"new width"</span>)
<span class="n">parser</span>.<span class="f">add_argument</span>(<span class="s">"--dry-run"</span>, <span class="n">action</span>=<span class="s">"store_true"</span>, <span class="n">help</span>=<span class="s">"only show the plan"</span>)

<span class="n">args</span> = <span class="n">parser</span>.<span class="f">parse_args</span>([<span class="s">"photos"</span>, <span class="s">"--width"</span>, <span class="s">"1200"</span>])
<span class="f">print</span>(<span class="n">args</span>.<span class="n">folder</span>, <span class="n">args</span>.<span class="n">width</span>, <span class="n">args</span>.<span class="n">dry_run</span>)     <span class="c"># photos 1200 False</span>'''
  ) + """
  <p>In a real script you write <code>parser.parse_args()</code> with nothing inside, and it reads what was typed. Giving it a list, as here, is how you try it out without a command line.</p>""",

 s3="""<p>Here is the shape to copy for any script you mean to keep:</p>
  """ + code("shrink.py",
  '''<span class="k">import</span> <span class="n">argparse</span>
<span class="k">import</span> <span class="n">logging</span>
<span class="k">import</span> <span class="n">sys</span>

<span class="n">log</span> = <span class="n">logging</span>.<span class="f">getLogger</span>(<span class="s">"shrink"</span>)

<span class="k">def</span> <span class="f">main</span>(<span class="n">argv</span>=<span class="k">None</span>):
    <span class="n">parser</span> = <span class="n">argparse</span>.<span class="f">ArgumentParser</span>(<span class="n">description</span>=<span class="s">"Shrink pictures"</span>)
    <span class="n">parser</span>.<span class="f">add_argument</span>(<span class="s">"files"</span>, <span class="n">nargs</span>=<span class="s">"+"</span>, <span class="n">help</span>=<span class="s">"one or more files"</span>)
    <span class="n">parser</span>.<span class="f">add_argument</span>(<span class="s">"--width"</span>, <span class="n">type</span>=<span class="n">int</span>, <span class="n">default</span>=800)
    <span class="n">parser</span>.<span class="f">add_argument</span>(<span class="s">"-v"</span>, <span class="s">"--verbose"</span>, <span class="n">action</span>=<span class="s">"store_true"</span>)
    <span class="n">args</span> = <span class="n">parser</span>.<span class="f">parse_args</span>(<span class="n">argv</span>)

    <span class="n">logging</span>.<span class="f">basicConfig</span>(<span class="n">level</span>=<span class="n">logging</span>.<span class="n">DEBUG</span> <span class="k">if</span> <span class="n">args</span>.<span class="n">verbose</span> <span class="k">else</span> <span class="n">logging</span>.<span class="n">INFO</span>,
                        <span class="n">format</span>=<span class="s">"%(levelname)s: %(message)s"</span>, <span class="n">force</span>=<span class="k">True</span>)
    <span class="n">failed</span> = 0
    <span class="k">for</span> <span class="n">name</span> <span class="k">in</span> <span class="n">args</span>.<span class="n">files</span>:
        <span class="n">log</span>.<span class="f">debug</span>(<span class="s">"looking at %s"</span>, <span class="n">name</span>)
        <span class="k">if</span> <span class="k">not</span> <span class="n">name</span>.<span class="f">lower</span>().<span class="f">endswith</span>(<span class="s">".jpg"</span>):
            <span class="n">log</span>.<span class="f">warning</span>(<span class="s">"%s is not a picture, skipped"</span>, <span class="n">name</span>)
            <span class="n">failed</span> += 1
            <span class="k">continue</span>
        <span class="n">log</span>.<span class="f">info</span>(<span class="s">"%s shrunk to %d"</span>, <span class="n">name</span>, <span class="n">args</span>.<span class="n">width</span>)
    <span class="k">return</span> 1 <span class="k">if</span> <span class="n">failed</span> <span class="k">else</span> 0

<span class="n">code</span> = <span class="f">main</span>([<span class="s">"a.jpg"</span>, <span class="s">"notes.txt"</span>, <span class="s">"--width"</span>, <span class="s">"1200"</span>])
<span class="f">print</span>(<span class="s">"exit code"</span>, <span class="n">code</span>)'''
  ) + """
  """ + ann([
    ("positional","<code>folder</code> or <code>files</code>, without dashes. It is required. <code>nargs=&quot;+&quot;</code> means one or more, and <code>nargs=&quot;*&quot;</code> means any number, even none."),
    ("option","<code>--width</code>, with dashes. It can be left out, and then the default is used. <code>type=int</code> turns the text into a number, or stops with a clear message."),
    ("<code>store_true</code>","A switch. <code>False</code> unless it is there. The dash in <code>--dry-run</code> becomes an underscore: <code>args.dry_run</code>."),
    ("<code>log.info</code>","The levels go up: debug, info, warning, error. You choose the lowest one that is shown, and the calls stay in the code."),
    ("<code>force=True</code>","Sets logging up again even if it was already set. You need it in the boxes on this page, where Python stays open between runs."),
  ]) + """
  <p>In the saved file, the last two lines are different. They run only when the file is started, and not when another script imports it:</p>
  """ + code("the last two lines",
  '''<span class="k">if</span> <span class="n">__name__</span> == <span class="s">"__main__"</span>:
    <span class="n">sys</span>.<span class="f">exit</span>(<span class="f">main</span>())'''
  ) + """
  <p><code>sys.exit</code> hands the number to whoever started the script. Zero means it worked, and anything else means it did not. A <code>.bat</code> file can then read it as <code>%errorlevel%</code> and stop before the next step.</p>
  """ + src("nb","Your <code>03_pdf_merge</code> script already has <code>argparse</code>, with <code>nargs=&quot;*&quot;</code> for the files, <code>-o</code> for the output name, and the same last lines with <code>main()</code>. What it does not have yet is an exit code: if there is nothing to merge, it prints a message and still ends with zero."),

 s4=matcher([
  ("A switch that is either there or not.",
   [("a","add_argument(&quot;--dry-run&quot;, action=&quot;store_true&quot;)"),("b","add_argument(&quot;dry_run&quot;)"),("c","add_argument(&quot;--dry-run&quot;, type=bool)")],"a"),
  ("A file could not be read, but the rest can go on.",
   [("a","log.debug(...)"),("b","log.warning(...)"),("c","sys.exit(0)")],"b"),
  ("Tell the <code>.bat</code> file that it failed.",
   [("a","print(&quot;failed&quot;)"),("b","sys.exit(0)"),("c","sys.exit(1)")],"c"),
 ]),

 s5=quiz(
  "Three messages are sent. Which ones are shown?",
  code("levels.py",
  '''<span class="k">import</span> <span class="n">logging</span>

<span class="n">logging</span>.<span class="f">basicConfig</span>(<span class="n">level</span>=<span class="n">logging</span>.<span class="n">WARNING</span>, <span class="n">format</span>=<span class="s">"%(message)s"</span>, <span class="n">force</span>=<span class="k">True</span>)
<span class="n">logging</span>.<span class="f">debug</span>(<span class="s">"one"</span>)
<span class="n">logging</span>.<span class="f">info</span>(<span class="s">"two"</span>)
<span class="n">logging</span>.<span class="f">warning</span>(<span class="s">"three"</span>)'''),
  [("a","one, two and three"),
   ("b","only three"),
   ("c","one and two")],
  "b",
  "<strong>Only three.</strong> The level is a lower limit. <code>WARNING</code> shows warnings and everything more serious, and hides info and debug.<p style=\"margin:10px 0 0\">Warning is also what you get if you set nothing at all. That is why <code>logging.info</code> seems to do nothing the first time people try it.</p><p style=\"margin:10px 0 0\">This is the advantage over <code>print</code>. You leave the detailed messages in the code for good, and a <code>-v</code> option brings them back on the day something goes wrong.</p>"),

 s6=mistakes([
  ("🚦","Using <code>type=bool</code> for a switch","<code>--dry-run False</code> then gives you <code>True</code>, because any text that is not empty is true, as in 2.2. On a script that moves files, that hurts. Use <code>action=&quot;store_true&quot;</code>."),
  ("✅","Printing an error and ending normally","If the script prints <code>failed</code> and then simply ends, the exit code is zero, and everything after it believes that it worked. Return a number from <code>main</code> and pass it to <code>sys.exit</code>. A text also works: <code>sys.exit(&quot;no files found&quot;)</code> prints it and ends with 1."),
  ("🗣️","Hiding the reason for a crash","<code>except Exception: log.error(&quot;it failed&quot;)</code> throws away the traceback you learned to read in 0.4. Inside an <code>except</code>, use <code>log.exception(&quot;it failed&quot;)</code>. It writes your message and the full traceback."),
 ]),

 s7="""<p>There is no command line in these boxes, so give <code>parse_args</code> a list, as in the lesson.</p>
  """ + exercises([
  ("Easy","Write a parser with a required <code>name</code>, an option <code>--times</code> that is a whole number with a default of 1, and a switch <code>--shout</code>. Print the greeting that many times, in capitals if asked. Try it with three different lists. Then try <code>[&quot;--help&quot;]</code>."),
  ("Medium","Go through a list of rows like <code>bolt,40</code>, with two bad ones. Add up the good quantities. Log each good row at debug and each bad one as a warning, with its row number. Run it once at level <code>INFO</code> and once at <code>DEBUG</code>, and compare what you see."),
  ("Stretch","Turn the sorter from 6.2 into a script that behaves. <code>main(argv)</code> takes a folder and <code>--dry-run</code>, logs every move, and returns 0 if it worked, or 1 if the folder does not exist. Call it three times: with a folder that is missing, with a dry run, and for real."),
 ]),

 s8=recap("What to carry forward",[
  "A setting you keep changing is an <b>option</b>, not a line of code.",
  "<b>argparse</b> reads, checks, and writes the <code>--help</code> for you.",
  "A switch is <code>action=&quot;store_true&quot;</code>, <b>never</b> <code>type=bool</code>.",
  "<b>logging</b> has levels. Leave the details in, and turn them on with <code>-v</code>.",
  "Exit code <b>0 means it worked</b>. Anything else means it did not.",
  "End with <code>if __name__ == &quot;__main__&quot;:</code> and <code>sys.exit(main())</code>.",
 ]),
),
]
