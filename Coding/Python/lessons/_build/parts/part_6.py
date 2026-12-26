# -*- coding: utf-8 -*-
"""Part VI — Files, Formats and the OS."""
from build import src, code, ann, matcher, quiz, mistakes, exercises, recap, tryit_notebook

LESSONS = [

# ───────────────────────────────────────────────────────────── 6.1
dict(
 id="6.1", short="Reading and writing files",
 notebook=("../my_scripts/index.html#02_bat_converter","Rebuild your .bat converter in My Scripts"),
 title="Reading and writing text files",
 sub="Everything a program knows disappears when it ends. A file is how it remembers. Python needs two lines to read one — and one wrong letter to erase it.",
 mins="12", meta3="Uses your own .bat converter",
 next=("Py_Lesson_6_2.html","6.2 Paths that work everywhere"),
 cobra={
  "s1":"Variables forget. Files remember.",
  "s2":"Mode w empties the file before you write a word.",
  "s3":"Read a line, strip it, use it. That is most file code.",
  "s4":"Which mode does this job need?",
  "s5":"A file has a bookmark. Reading moves it.",
  "s6":"Say the encoding out loud, every time.",
  "s7":"Make a file, then read it back.",
  "s8":"Next: paths that work on any machine."
 },

 s1="""<p class="lead">Run a program that builds a perfect parts list, let it finish, and the list is gone. Variables live in memory, and memory is handed back the moment the program ends.</p>
  <p>To keep something you write it to a file. To use it tomorrow, or in another program, you read it back. In C that meant <code>fopen</code>, a check for <code>NULL</code>, a buffer you had to size yourself, a loop around <code>fgets</code>, and an <code>fclose</code> you had to remember. In Python it is two lines, and the closing is done for you.</p>
  <p>That ease has a price. Python will also empty a file in one line, without asking. This lesson is about the letter that decides which of the two you get.</p>""",

 s2="""<p>Opening a file gives you a <em>file object</em>. It is not the text. It is a connection to the text, with a bookmark that remembers how far you have got. Every read moves the bookmark forward, and it does not move back by itself.</p>
  """ + code("open.py",
  '''<span class="k">with</span> <span class="f">open</span>(<span class="s">"parts.txt"</span>, <span class="s">"r"</span>, <span class="n">encoding</span>=<span class="s">"utf-8"</span>) <span class="k">as</span> <span class="n">f</span>:
    <span class="n">text</span> = <span class="n">f</span>.<span class="f">read</span>()      <span class="c"># the whole file, as one string</span>

<span class="f">print</span>(<span class="n">text</span>)              <span class="c"># the file is already closed here</span>'''
  ) + """
  <p>The <code>with</code> block closes the file when you leave it, even if something inside fails. It is the <code>try</code> and <code>finally</code> from 5.1, already written for you. The second argument is the <strong>mode</strong>, and it is one letter:</p>
  <table class="cmp">
    <tr><th>Mode</th><th>File exists</th><th>File missing</th></tr>
    <tr><td>"r" read</td><td>starts at the top</td><td>error</td></tr>
    <tr><td>"w" write</td><td><b>emptied at once</b></td><td>created</td></tr>
    <tr><td>"a" append</td><td>kept, and you add to the end</td><td>created</td></tr>
    <tr><td>"x" create</td><td>error</td><td>created</td></tr>
  </table>
  <p>Leave the mode out and you get <code>&quot;r&quot;</code>. The two errors are <code>FileNotFoundError</code> for <code>&quot;r&quot;</code> and <code>FileExistsError</code> for <code>&quot;x&quot;</code>.</p>
  <p>Look at the second row again. The file is emptied by <code>open</code>, not by <code>write</code>. If your program crashes on the next line, the old contents are already gone.</p>""",

 s3="""<p>Write a file, then read it back one line at a time.</p>
  """ + code("parts_file.py",
  '''<span class="n">parts</span> = [<span class="s">"bolt"</span>, <span class="s">"nut"</span>, <span class="s">"washer"</span>]

<span class="k">with</span> <span class="f">open</span>(<span class="s">"parts.txt"</span>, <span class="s">"w"</span>, <span class="n">encoding</span>=<span class="s">"utf-8"</span>) <span class="k">as</span> <span class="n">f</span>:
    <span class="k">for</span> <span class="n">part</span> <span class="k">in</span> <span class="n">parts</span>:
        <span class="n">f</span>.<span class="f">write</span>(<span class="n">part</span> + <span class="s">"\\n"</span>)     <span class="c"># write() adds no newline</span>

<span class="k">with</span> <span class="f">open</span>(<span class="s">"parts.txt"</span>, <span class="n">encoding</span>=<span class="s">"utf-8"</span>) <span class="k">as</span> <span class="n">f</span>:
    <span class="k">for</span> <span class="n">line</span> <span class="k">in</span> <span class="n">f</span>:               <span class="c"># one line at a time</span>
        <span class="n">name</span> = <span class="n">line</span>.<span class="f">strip</span>()      <span class="c"># drop the newline at the end</span>
        <span class="f">print</span>(<span class="n">name</span>.<span class="f">upper</span>())'''
  ) + """
  """ + ann([
    ("<code>write</code>","Writes exactly the string you give it. <code>print</code> adds a new line for you and <code>write</code> does not, so you add <code>\\n</code> yourself. It takes strings only: a number needs <code>str()</code> or an f-string first."),
    ("<code>for line in f</code>","The normal way to read. It holds one line in memory at a time, so it works on a file of any size."),
    ("<code>strip()</code>","Every line you read still ends with its newline. Strip it before you compare it or print it."),
    ("other ways","<code>f.read()</code> gives one string. <code>f.readlines()</code> gives a list of lines. Both load the whole file, which is fine when it is small."),
  ]) + """
  <p>Now the same three moves in a program you already use:</p>
  """ + code("your bat converter, shortened",
  '''<span class="k">with</span> <span class="f">open</span>(<span class="n">txt_path</span>, <span class="s">"r"</span>, <span class="n">encoding</span>=<span class="s">"utf-8"</span>) <span class="k">as</span> <span class="n">txt_file</span>:
    <span class="n">lines</span> = [<span class="n">line</span>.<span class="f">strip</span>() <span class="k">for</span> <span class="n">line</span> <span class="k">in</span> <span class="n">txt_file</span> <span class="k">if</span> <span class="n">line</span>.<span class="f">strip</span>()]

<span class="k">with</span> <span class="f">open</span>(<span class="n">bat_path</span>, <span class="s">"w"</span>, <span class="n">encoding</span>=<span class="s">"utf-8"</span>) <span class="k">as</span> <span class="n">bat_file</span>:
    <span class="n">bat_file</span>.<span class="f">write</span>(<span class="s">"@echo off\\n"</span>)
    <span class="k">for</span> <span class="n">line</span> <span class="k">in</span> <span class="n">lines</span>:
        <span class="n">bat_file</span>.<span class="f">write</span>(<span class="f">classify_line</span>(<span class="n">line</span>) + <span class="s">"\\n"</span>)'''
  ) + """
  """ + src("nb","This is the core of your <code>02_bat_converter</code> script. It reads every line, strips it, and skips the blank ones, all in one comprehension from 3.6. Then it writes a new file with <code>&quot;w&quot;</code>. That mode is right here: the <code>.bat</code> file is made fresh each time, so there is nothing in it to lose."),

 s4=matcher([
  ("Add today's result to the end of a log you have kept for a year.",
   [("a","&quot;w&quot;"),("b","&quot;a&quot;"),("c","&quot;r&quot;")],"b"),
  ("Make a fresh report each run, replacing the last one.",
   [("a","&quot;w&quot;"),("b","&quot;a&quot;"),("c","&quot;x&quot;")],"a"),
  ("Create a file, but refuse if one with that name is already there.",
   [("a","&quot;w&quot;"),("b","&quot;a&quot;"),("c","&quot;x&quot;")],"c"),
 ]),

 s5=quiz(
  "The file has two lines. What does this print?",
  code("twice.py",
  '''<span class="k">with</span> <span class="f">open</span>(<span class="s">"parts.txt"</span>, <span class="n">encoding</span>=<span class="s">"utf-8"</span>) <span class="k">as</span> <span class="n">f</span>:
    <span class="n">first</span> = <span class="n">f</span>.<span class="f">readlines</span>()
    <span class="n">second</span> = <span class="n">f</span>.<span class="f">readlines</span>()

<span class="f">print</span>(<span class="f">len</span>(<span class="n">first</span>), <span class="f">len</span>(<span class="n">second</span>))'''),
  [("a","2 2"),
   ("b","2 0"),
   ("c","An error, because the file was already read.")],
  "b",
  "<strong>2 0.</strong> The first <code>readlines()</code> moves the bookmark to the end of the file. The second one starts from there, finds nothing left, and gives you an empty list.<p style=\"margin:10px 0 0\">There is no error, which is what makes this one slippery. The program carries on with an empty list and a loop that never runs.</p><p style=\"margin:10px 0 0\">The fix is to read once and keep the result: <code>lines = f.readlines()</code>, then use <code>lines</code> as often as you like. If you really need to read again, <code>f.seek(0)</code> puts the bookmark back at the top.</p>"),

 s6=mistakes([
  ("🧨","Opening with <code>&quot;w&quot;</code> to add one line","The whole file is emptied the moment you open it, and Python does not warn you. To add, use <code>&quot;a&quot;</code>. When you are not sure whether a file is precious, use <code>&quot;x&quot;</code> and let Python refuse."),
  ("👻","Forgetting that lines end with <code>\\n</code>","<code>if line == &quot;bolt&quot;:</code> is never true when the line is really <code>&quot;bolt\\n&quot;</code>. It looks right when you print it, because the newline is invisible. Strip first, then compare. When in doubt, <code>print(repr(line))</code> shows what is really there."),
  ("🔤","Leaving out <code>encoding</code>","Until Python 3.15, Windows opens text files with an older encoding that depends on the PC's language. Your file works on one machine, then shows garbage or raises <code>UnicodeDecodeError</code> on another. Write <code>encoding=&quot;utf-8&quot;</code> every time, for reading and for writing. Your converter already does."),
 ]),

 s7="""<p>Each exercise makes its own file first, so you can run it right here. Files made in this page are not on your PC, and they are gone when you reload.</p>
  """ + exercises([
  ("Easy","Write four part names to <code>parts.txt</code>, one on each line. Then open it again and print each name with its number in front, like <code>1 bolt</code>. Use <code>enumerate</code>."),
  ("Medium","Write <code>log_event(text)</code> that adds one line to <code>log.txt</code>. Call it four times, with two of the messages containing the word <code>error</code>. Then read the file and print only the error lines and how many there were. Run it twice, and explain why the count changed."),
  ("Stretch","Rebuild a small version of your converter. Write <code>links.txt</code> with three web addresses and one blank line. Read it, skip the blank line, and write <code>links.bat</code> with <code>@echo off</code> first and then one <code>start &quot;&quot; &quot;address&quot;</code> line for each link. Print the finished file. Then say what would go wrong if you opened <code>links.bat</code> with <code>&quot;a&quot;</code>."),
 ]),

 s8=recap("What to carry forward",[
  "Use <code>with open(name, mode, encoding=&quot;utf-8&quot;) as f:</code> and the file <b>closes itself</b>, even after an error.",
  "<b>r</b> reads, <b>w</b> replaces, <b>a</b> adds to the end, <b>x</b> creates and refuses to overwrite.",
  "<b>w empties the file when it opens</b>, before you write anything.",
  "Loop with <code>for line in f:</code> and <b>strip each line</b>, because the newline comes with it.",
  "<code>write()</code> adds <b>no newline</b> and accepts only strings.",
  "A file has a <b>bookmark</b>. Read once, keep the result, and use that.",
 ]),
),
]
