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

# ───────────────────────────────────────────────────────────── 6.2
dict(
 id="6.2", short="Paths that work everywhere",
 notebook=("../my_scripts/index.html#01_image_shrink","Rebuild your image shrinker in My Scripts"),
 title="Paths that work everywhere — os and pathlib",
 sub="A path is only an address. Most file errors come from two questions nobody asked: where does this address start, and is anything there?",
 mins="13", meta3="Uses two of your own scripts",
 next=("Py_Lesson_6_3.html","6.3 CSV files"),
 cobra={
  "s1":"The file is there. You are looking from the wrong place.",
  "s2":"A path is an address, not a house.",
  "s3":"Your two scripts do the same job in two styles.",
  "s4":"Which one finds it?",
  "s5":"Writing an address builds nothing.",
  "s6":"Backslashes bite. Use a slash.",
  "s7":"Print first, move later.",
  "s8":"Next: CSV, and why Excel shows garbage."
 },

 s1="""<p class="lead">Your script opens <code>parts.txt</code> and works. You run it from another folder and get <code>FileNotFoundError</code>, while the file sits right next to the script, exactly where you left it.</p>
  <p>Python did not look next to the script. A short path like <code>parts.txt</code> starts from the folder your terminal was in when you started the program. That is called the <em>current working directory</em>, and it changes depending on how you run things.</p>
  <p>This lesson fixes both halves of the problem: knowing where a path starts, and building one without gluing strings and backslashes together by hand.</p>""",

 s2="""<p>There are two ways to handle paths in Python. <code>os</code> is the older one and treats a path as a plain string. <code>pathlib</code> is the newer one and gives you a <code>Path</code> object that knows its own parts. You will read both. Write <code>pathlib</code>.</p>
  """ + code("path_parts.py",
  '''<span class="k">from</span> <span class="n">pathlib</span> <span class="k">import</span> <span class="n">Path</span>

<span class="n">p</span> = <span class="f">Path</span>(<span class="s">"reports"</span>) / <span class="s">"2026"</span> / <span class="s">"parts.txt"</span>   <span class="c"># / joins the pieces</span>

<span class="f">print</span>(<span class="n">p</span>.<span class="n">name</span>)      <span class="c"># parts.txt</span>
<span class="f">print</span>(<span class="n">p</span>.<span class="n">stem</span>)      <span class="c"># parts</span>
<span class="f">print</span>(<span class="n">p</span>.<span class="n">suffix</span>)    <span class="c"># .txt</span>
<span class="f">print</span>(<span class="n">p</span>.<span class="n">parent</span>)    <span class="c"># reports/2026</span>
<span class="f">print</span>(<span class="n">p</span>.<span class="f">exists</span>())  <span class="c"># False</span>'''
  ) + """
  <p>The <code>/</code> is not division here. Between a <code>Path</code> and a string it means join, and it uses the right separator for the machine. On Windows the fourth line prints with a backslash instead.</p>
  <p>The last line matters most. A <code>Path</code> is an address, not a file. Writing an address on an envelope does not build the house, and making a <code>Path</code> does not create anything on the disk.</p>
  <table class="cmp">
    <tr><th>Ask for</th><th>You get</th></tr>
    <tr><td>Path.cwd()</td><td>the folder the program was started from</td></tr>
    <tr><td>Path(__file__).parent</td><td>the folder the script is saved in</td></tr>
    <tr><td>p.resolve()</td><td>the full address, from the very top</td></tr>
    <tr><td>p.mkdir()</td><td>a real folder, made on the disk</td></tr>
  </table>""",

 s3="""<p>Make a small folder, then move the pictures out of it.</p>
  """ + code("move_photos.py",
  '''<span class="k">from</span> <span class="n">pathlib</span> <span class="k">import</span> <span class="n">Path</span>

<span class="n">folder</span> = <span class="f">Path</span>(<span class="s">"photos"</span>)
<span class="n">folder</span>.<span class="f">mkdir</span>(<span class="n">exist_ok</span>=<span class="k">True</span>)              <span class="c"># fine if it is already there</span>
<span class="k">for</span> <span class="n">name</span> <span class="k">in</span> [<span class="s">"a.jpg"</span>, <span class="s">"b.JPG"</span>, <span class="s">"notes.txt"</span>]:
    (<span class="n">folder</span> / <span class="n">name</span>).<span class="f">write_text</span>(<span class="s">"test"</span>, <span class="n">encoding</span>=<span class="s">"utf-8"</span>)

<span class="n">old</span> = <span class="n">folder</span> / <span class="s">"Old"</span>
<span class="n">old</span>.<span class="f">mkdir</span>(<span class="n">exist_ok</span>=<span class="k">True</span>)

<span class="k">for</span> <span class="n">p</span> <span class="k">in</span> <span class="f">sorted</span>(<span class="n">folder</span>.<span class="f">iterdir</span>()):       <span class="c"># everything in the folder</span>
    <span class="k">if</span> <span class="n">p</span>.<span class="n">suffix</span>.<span class="f">lower</span>() != <span class="s">".jpg"</span>:
        <span class="k">continue</span>
    <span class="n">p</span>.<span class="f">replace</span>(<span class="n">old</span> / <span class="n">p</span>.<span class="n">name</span>)              <span class="c"># move it</span>
    <span class="f">print</span>(<span class="s">"moved"</span>, <span class="n">p</span>.<span class="n">name</span>)'''
  ) + """
  """ + ann([
    ("<code>mkdir</code>","Makes one folder. Add <code>parents=True</code> to make the folders above it too. <code>exist_ok=True</code> means no error if it is already there."),
    ("<code>write_text</code>","Opens, writes and closes in one step. <code>read_text</code> is the other half. Both are fine for small files, and both take <code>encoding</code>."),
    ("<code>iterdir()</code>","Gives a <code>Path</code> for everything inside, folders included. <code>sorted</code> puts them in order and finishes the list before anything moves."),
    ("<code>lower()</code>","Cameras write <code>.JPG</code> and phones write <code>.jpg</code>. Lower the suffix before you compare."),
    ("<code>replace</code>","Moves a file on the same drive, and overwrites one with the same name. To move between drives use <code>shutil.move</code>."),
  ]) + """
  <p>You have written this program before. This is the middle of your image shrinker, in the older style:</p>
  """ + code("your image shrinker, shortened",
  '''<span class="n">old_folder</span> = <span class="n">os</span>.<span class="n">path</span>.<span class="f">join</span>(<span class="n">script_dir</span>, <span class="s">"Old"</span>)
<span class="n">os</span>.<span class="f">makedirs</span>(<span class="n">old_folder</span>, <span class="n">exist_ok</span>=<span class="k">True</span>)

<span class="k">for</span> <span class="n">filename</span> <span class="k">in</span> <span class="n">os</span>.<span class="f">listdir</span>(<span class="n">script_dir</span>):
    <span class="k">if</span> <span class="k">not</span> <span class="n">filename</span>.<span class="f">lower</span>().<span class="f">endswith</span>(<span class="s">".jpg"</span>):
        <span class="k">continue</span>
    <span class="n">input_path</span> = <span class="n">os</span>.<span class="n">path</span>.<span class="f">join</span>(<span class="n">script_dir</span>, <span class="n">filename</span>)
    <span class="n">backup_path</span> = <span class="n">os</span>.<span class="n">path</span>.<span class="f">join</span>(<span class="n">old_folder</span>, <span class="n">filename</span>)
    <span class="n">shutil</span>.<span class="f">move</span>(<span class="n">input_path</span>, <span class="n">backup_path</span>)'''
  ) + """
  <p>Notice that <code>os.listdir</code> gives bare names, so every one has to be joined to its folder again before you can use it. <code>iterdir</code> gives whole paths, and that step disappears.</p>
  """ + src("nb","Your <code>03_pdf_merge</code> script already uses <code>pathlib</code>. It finds its files with <code>search_dir.glob(&quot;*.pdf&quot;)</code>, which means every name here that ends in <code>.pdf</code>. So you own one script in each style, and they are worth reading side by side."),

 s4=matcher([
  ("The folder your script is saved in, wherever you run it from.",
   [("a","Path.cwd()"),("b","Path(__file__).parent"),("c","Path(&quot;.&quot;)")],"b"),
  ("Only the <code>.pdf</code> part of <code>scan.pdf</code>.",
   [("a","p.name"),("b","p.stem"),("c","p.suffix")],"c"),
  ("Every <code>.jpg</code> in this folder and in all the folders inside it.",
   [("a","p.glob(&quot;*.jpg&quot;)"),("b","p.rglob(&quot;*.jpg&quot;)"),("c","p.iterdir()")],"b"),
 ]),

 s5=quiz(
  "There is no <code>archive</code> folder yet. What does this print?",
  code("address.py",
  '''<span class="k">from</span> <span class="n">pathlib</span> <span class="k">import</span> <span class="n">Path</span>

<span class="n">p</span> = <span class="f">Path</span>(<span class="s">"archive"</span>) / <span class="s">"jan.txt"</span>
<span class="f">print</span>(<span class="n">p</span>.<span class="n">name</span>, <span class="n">p</span>.<span class="f">exists</span>())'''),
  [("a","jan.txt True"),
   ("b","jan.txt False"),
   ("c","It raises FileNotFoundError.")],
  "b",
  "<strong>jan.txt False.</strong> Making a <code>Path</code> only writes down an address. Python does not look at the disk until you ask it to, and <code>exists()</code> is the first line that asks.<p style=\"margin:10px 0 0\">The name still works, because it comes from the text of the path and not from a real file.</p><p style=\"margin:10px 0 0\">The error comes later, if you try to write there. Opening a file for writing creates the file, but never the folder around it. Call <code>p.parent.mkdir(parents=True, exist_ok=True)</code> first.</p>"),

 s6=mistakes([
  ("🪤","Typing Windows backslashes in a plain string","<code>&quot;C:\\new\\table.txt&quot;</code> is broken before Python opens anything. <code>\\n</code> is a newline and <code>\\t</code> is a tab. Use forward slashes, which Windows accepts, or put an <code>r</code> in front: <code>r&quot;C:\\new\\table.txt&quot;</code>."),
  ("🧭","Not knowing where you are","When a file is there but Python says it is not, print <code>Path.cwd()</code> before you change anything else. Nine times out of ten the program is looking in another folder. Start from <code>Path(__file__).parent</code> when the file belongs to the script."),
  ("🗂️","Expecting <code>open</code> to make the folder","Mode <code>&quot;w&quot;</code> creates a missing file. It does not create a missing folder, so you get <code>FileNotFoundError</code> while trying to write, which looks impossible until you have seen it once. Make the folder first with <code>mkdir</code>."),
 ]),

 s7="""<p>These run right here in small pretend folders. A box on this page is not a saved script, so <code>__file__</code> does not work in it. Use plain paths. The last exercise uses the folder from the one before it, so go in order.</p>
  """ + exercises([
  ("Easy","Build the path <code>reports/2026/jan.txt</code> with <code>/</code>. Make its folder with <code>mkdir</code>, write one line into the file, then print its name, its stem, its suffix and whether it exists."),
  ("Medium","Make a folder called <code>inbox</code> and put five empty files in it with <code>touch()</code>, using at least three different endings. Then count how many files there are of each ending with a dictionary, and print the result. Treat <code>.JPG</code> and <code>.jpg</code> as the same."),
  ("Stretch","Sort that <code>inbox</code> into folders, one for each ending, so <code>a.pdf</code> goes to <code>inbox/pdf/a.pdf</code>. Put <code>dry_run = True</code> at the top. While it is true, only print what would move. Check the list, then set it to <code>False</code> and run it again. Skip anything that is a folder: <code>p.is_file()</code> tells you."),
 ]),

 s8=recap("What to carry forward",[
  "A short path starts at <b>the folder you ran from</b>, not at the script.",
  "Join with <code>/</code>: <code>Path(&quot;reports&quot;) / &quot;jan.txt&quot;</code>. No backslashes.",
  "<code>name</code>, <code>stem</code>, <code>suffix</code> and <code>parent</code> <b>take a path apart</b> for you.",
  "A <code>Path</code> is <b>only an address</b>. Nothing exists until you make it.",
  "<code>mkdir(parents=True, exist_ok=True)</code> <b>before you write</b>.",
  "Before a program moves files, let it <b>print the plan first</b>.",
 ]),
),

# ───────────────────────────────────────────────────────────── 6.3
dict(
 id="6.3", short="CSV files",
 notebook=("../my_scripts/index.html#05_sorting_centre","Plan the CSV log for your Sorting centre"),
 title="CSV — read, write, and the encoding trap",
 sub="CSV is a table saved as plain text, and nearly every program can open it. It looks simple enough to handle by hand. Two traps say otherwise.",
 mins="13", meta3="Fixes the garbage in Excel",
 next=("Py_Lesson_6_4.html","6.4 JSON files"),
 cobra={
  "s1":"It looks like split will do. It will not.",
  "s2":"Let the csv module worry about the quotes.",
  "s3":"One small word stops Excel showing garbage.",
  "s4":"Which tool for this job?",
  "s5":"Everything in a CSV is text.",
  "s6":"Two of these make no sound at all.",
  "s7":"Read, check, write.",
  "s8":"Next: JSON, for data that is not a table."
 },

 s1="""<p class="lead">Open a parts list in Excel, save it as CSV, and you have a file Python can read without installing anything. One line for each row, with a comma between the cells.</p>
  <p>So you write <code>line.split(&quot;,&quot;)</code>, and it works, until somebody names a part <code>Bolt, M8</code>. That row now has one cell too many, and every column after it is wrong. Lesson 1.4 warned you about this one.</p>
  <p>The second trap waits on the way back. You write a file with Japanese part names, double-click it, and Excel fills the column with nonsense. Your file is fine. Excel guessed the wrong encoding. Both problems have short, boring fixes, and this lesson is those fixes.</p>""",

 s2="""<p>A cell that contains a comma is wrapped in quotes. <code>split</code> knows nothing about that rule. The <code>csv</code> module does.</p>
  """ + code("why_csv.py",
  '''<span class="k">import</span> <span class="n">csv</span>

<span class="n">line</span> = <span class="s">'B-01,"Bolt, M8",40'</span>

<span class="f">print</span>(<span class="n">line</span>.<span class="f">split</span>(<span class="s">","</span>))            <span class="c"># four pieces, and wrong</span>
<span class="f">print</span>(<span class="f">next</span>(<span class="n">csv</span>.<span class="f">reader</span>([<span class="n">line</span>])))   <span class="c"># ['B-01', 'Bolt, M8', '40']</span>'''
  ) + """
  <p>Look at the last cell. It is <code>'40'</code> with quotes, not a number. A CSV file has no types. <strong>Every cell comes back as a string</strong>, and turning it into a number is your job.</p>
  <table class="cmp">
    <tr><th>Tool</th><th>What it does</th></tr>
    <tr><td>csv.reader</td><td>gives each row as a list</td></tr>
    <tr><td>csv.DictReader</td><td>gives each row as a dictionary, with the header as the keys</td></tr>
    <tr><td>csv.writer</td><td>writes lists</td></tr>
    <tr><td>csv.DictWriter</td><td>writes dictionaries</td></tr>
  </table>
  <p>Prefer <code>DictReader</code>. <code>row[&quot;qty&quot;]</code> keeps working when someone adds a column in the middle, and <code>row[2]</code> does not.</p>""",

 s3="""<p>Write a table that Excel opens correctly, then read it back.</p>
  """ + code("parts_csv.py",
  '''<span class="k">import</span> <span class="n">csv</span>

<span class="n">rows</span> = [
    [<span class="s">"code"</span>, <span class="s">"name"</span>, <span class="s">"qty"</span>],
    [<span class="s">"B-01"</span>, <span class="s">"Bolt, M8"</span>, 40],
    [<span class="s">"N-02"</span>, <span class="s">"ナット"</span>, 12],
]

<span class="k">with</span> <span class="f">open</span>(<span class="s">"parts.csv"</span>, <span class="s">"w"</span>, <span class="n">newline</span>=<span class="s">""</span>, <span class="n">encoding</span>=<span class="s">"utf-8-sig"</span>) <span class="k">as</span> <span class="n">f</span>:
    <span class="n">csv</span>.<span class="f">writer</span>(<span class="n">f</span>).<span class="f">writerows</span>(<span class="n">rows</span>)

<span class="k">with</span> <span class="f">open</span>(<span class="s">"parts.csv"</span>, <span class="n">newline</span>=<span class="s">""</span>, <span class="n">encoding</span>=<span class="s">"utf-8-sig"</span>) <span class="k">as</span> <span class="n">f</span>:
    <span class="k">for</span> <span class="n">row</span> <span class="k">in</span> <span class="n">csv</span>.<span class="f">DictReader</span>(<span class="n">f</span>):
        <span class="n">qty</span> = <span class="f">int</span>(<span class="n">row</span>[<span class="s">"qty"</span>])            <span class="c"># text until you convert it</span>
        <span class="f">print</span>(<span class="n">row</span>[<span class="s">"name"</span>], <span class="n">qty</span> * 2)'''
  ) + """
  """ + ann([
    ("<code>newline=&quot;&quot;</code>","The <code>csv</code> module writes its own line endings. Without this, Windows adds a second one and you see an empty row between every two rows."),
    ("<code>utf-8-sig</code>","UTF-8 with a small invisible mark at the front. Excel sees the mark and reads the file correctly. When reading, it removes the mark if there is one."),
    ("<code>DictReader</code>","Uses the first row as the keys, so your loop starts at the first real row."),
    ("<code>int()</code>","Fails with <code>ValueError</code> on an empty cell or on <code>n/a</code>. For a file made by people, catch it, as in 5.1."),
  ]) + """
  <p>Which encoding do you name? It depends on who made the file:</p>
  <table class="cmp">
    <tr><th>Encoding</th><th>When</th></tr>
    <tr><td>utf-8-sig</td><td>Excel will open it, or Excel saved it as CSV UTF-8</td></tr>
    <tr><td>utf-8</td><td>only other programs will read it</td></tr>
    <tr><td>cp932</td><td>Excel on a Japanese PC saved it as plain CSV</td></tr>
  </table>
  <p>To see the trap for yourself, read text with the wrong one:</p>
  """ + code("wrong_encoding.py",
  '''<span class="n">data</span> = <span class="s">"ボルト"</span>.<span class="f">encode</span>(<span class="s">"utf-8"</span>)          <span class="c"># the bytes in the file</span>

<span class="f">print</span>(<span class="n">data</span>.<span class="f">decode</span>(<span class="s">"utf-8"</span>))             <span class="c"># ボルト</span>
<span class="f">print</span>(<span class="n">data</span>.<span class="f">decode</span>(<span class="s">"cp932"</span>, <span class="s">"replace"</span>))  <span class="c"># garbage: 繝懊Ν and so on</span>'''
  ) + """
  <p>The bytes never changed. Only the guess did. So garbage on the screen usually means a wrong encoding, not a damaged file. Do not save it in that state, or the damage becomes real.</p>
  """ + src("nb","The plan for your <code>05_sorting_centre</code> tool lists a CSV log. This is the lesson for it: one row for each file moved, with the old path, the new path and the reason. You can sort it in Excel, and it is how you undo a bad run."),

 s4=matcher([
  ("Read rows by column name, so a new column in the middle breaks nothing.",
   [("a","csv.reader"),("b","csv.DictReader"),("c","line.split")],"b"),
  ("Write a file with Japanese names that a colleague will double-click.",
   [("a","utf-8"),("b","cp932"),("c","utf-8-sig")],"c"),
  ("Use the quantity column in a sum.",
   [("a","int(row[&quot;qty&quot;])"),("b","row[&quot;qty&quot;]"),("c","str(row[&quot;qty&quot;])")],"a"),
 ]),

 s5=quiz(
  "The reader also accepts a list of lines. What does this print?",
  code("double.py",
  '''<span class="k">import</span> <span class="n">csv</span>

<span class="n">lines</span> = [<span class="s">"name,qty"</span>, <span class="s">"bolt,40"</span>]
<span class="k">for</span> <span class="n">row</span> <span class="k">in</span> <span class="n">csv</span>.<span class="f">DictReader</span>(<span class="n">lines</span>):
    <span class="f">print</span>(<span class="n">row</span>[<span class="s">"qty"</span>] * 2)'''),
  [("a","80"),
   ("b","4040"),
   ("c","It raises TypeError.")],
  "b",
  "<strong>4040.</strong> The cell is the string <code>&quot;40&quot;</code>, and a string times two is that string twice.<p style=\"margin:10px 0 0\">This is the bad kind of bug, because nothing stops. You get a number that looks like a number, and it is far too big. In a long report nobody notices.</p><p style=\"margin:10px 0 0\">Convert each cell as you read it, at the top of the loop: <code>qty = int(row[&quot;qty&quot;])</code>. Then the rest of the code works with real numbers, and a bad cell fails on the line where it was read.</p>"),

 s6=mistakes([
  ("👥","Leaving out <code>newline=&quot;&quot;</code>","On Windows your file gets an empty row after every real one. It does not happen on Mac or Linux, or in the boxes on this page, so you may only hear about it from someone else. Put it in every <code>open</code> that belongs to a CSV."),
  ("🎭","A <code>KeyError</code> for a column you can see","Excel's invisible mark sticks to the first heading when you read with plain <code>utf-8</code>. The key is then not <code>code</code> but the mark and <code>code</code> together. It looks identical when you print it. Read with <code>utf-8-sig</code>, which copes with both kinds of file."),
  ("🔢","Losing the zeros at the front","A part number like <code>00417</code> is safe in the file and safe in Python, as long as you leave it as text. <code>int()</code> makes it 417, and so does Excel when you double-click the file and save it. Convert quantities. Never convert codes."),
 ]),

 s7="""<p>These run right here. The second one uses the file from the first, so go in order. If you reload the page, run the first again.</p>
  """ + exercises([
  ("Easy","Write <code>parts.csv</code> with a header and four parts, and give one of them a name with a comma in it. Read it back with <code>DictReader</code> and print each name with its quantity. Check that the comma survived."),
  ("Medium","Read the same file and print the total quantity. Then write <code>low.csv</code> with only the parts that have fewer than 20 left, using <code>DictWriter</code> with <code>writeheader()</code>. Read it back and print it to check."),
  ("Stretch","Write a file where one quantity is <code>n/a</code> and one is empty. Send the good rows to <code>clean.csv</code> and the bad ones to <code>rejected.csv</code>, with an extra column called <code>reason</code>. Print how many went to each. No row may disappear without a trace."),
 ]),

 s8=recap("What to carry forward",[
  "Use the <b>csv module</b>, never <code>split(&quot;,&quot;)</code>. A cell can contain a comma.",
  "Open with <code>newline=&quot;&quot;</code>, or Windows adds <b>empty rows</b>.",
  "<code>encoding=&quot;utf-8-sig&quot;</code> when <b>Excel</b> is on either side.",
  "<code>DictReader</code> gives rows <b>by column name</b>.",
  "Every cell is <b>text</b>. Convert quantities as you read them, and leave codes alone.",
  "Garbage on the screen means the <b>wrong encoding</b>. Do not save over the file.",
 ]),
),

# ───────────────────────────────────────────────────────────── 6.4
dict(
 id="6.4", short="JSON files",
 notebook=("../my_scripts/index.html","See what scripts.json builds in My Scripts"),
 title="JSON — load, dump, nest",
 sub="A table has rows and columns. Real data has lists inside records inside lists. JSON saves that shape exactly as it is, and Python reads it back in one line.",
 mins="12", meta3="Reads a real file from this site",
 next=("Py_Lesson_7_1.html","7.1 random"),
 cobra={
  "s1":"If it is not a table, do not force it into one.",
  "s2":"The s stands for string.",
  "s3":"One step at a time, from the outside in.",
  "s4":"load, loads, dump or dumps?",
  "s5":"JSON keys are always text.",
  "s6":"Make the text first. Open the file second.",
  "s7":"Save it, break it, survive it.",
  "s8":"That is Part VI done. Next: the standard library."
 },

 s1="""<p class="lead">Try to put your scripts into a CSV. Each one has a title and a path, which is easy. Then each one also has a list of things it taught you, and one has five while another has seven. How many columns is that?</p>
  <p>There is no good answer, because the data is not a table. It is a list of records, and each record holds a list of its own. In Python you already know how to write that down: a list of dictionaries with lists inside, from Part III.</p>
  <p>JSON is that same shape, saved as text. Settings files use it, and so does nearly every service on the internet that answers a program. In Part X it is most of what you will read.</p>""",

 s2="""<p>Four functions, and the names tell you which is which. An <code>s</code> at the end means <em>string</em>. Without the <code>s</code> it works on an open file.</p>
  <table class="cmp">
    <tr><th>Function</th><th>What it does</th></tr>
    <tr><td>json.dumps</td><td>Python data to a string</td></tr>
    <tr><td>json.loads</td><td>a string to Python data</td></tr>
    <tr><td>json.dump</td><td>Python data into an open file</td></tr>
    <tr><td>json.load</td><td>an open file to Python data</td></tr>
  </table>
  """ + code("there_and_back.py",
  '''<span class="k">import</span> <span class="n">json</span>

<span class="n">part</span> = {<span class="s">"code"</span>: <span class="s">"B-01"</span>, <span class="s">"sizes"</span>: [6, 8], <span class="s">"in_stock"</span>: <span class="k">True</span>, <span class="s">"note"</span>: <span class="k">None</span>}

<span class="n">text</span> = <span class="n">json</span>.<span class="f">dumps</span>(<span class="n">part</span>)
<span class="f">print</span>(<span class="n">text</span>)
<span class="c"># {"code": "B-01", "sizes": [6, 8], "in_stock": true, "note": null}</span>

<span class="n">back</span> = <span class="n">json</span>.<span class="f">loads</span>(<span class="n">text</span>)
<span class="f">print</span>(<span class="n">back</span> == <span class="n">part</span>)      <span class="c"># True</span>'''
  ) + """
  <p>The text looks almost like Python, but not quite. <code>True</code> becomes <code>true</code>, <code>None</code> becomes <code>null</code>, and strings always use double quotes. The module translates both ways, so you never write those by hand.</p>
  <p>Unlike CSV, JSON keeps types. The number 6 comes back as a number.</p>""",

 s3="""<p>Save some settings, then read them back and reach inside.</p>
  """ + code("settings.py",
  '''<span class="k">import</span> <span class="n">json</span>

<span class="n">settings</span> = {
    <span class="s">"folder"</span>: <span class="s">"photos"</span>,
    <span class="s">"sizes"</span>: [800, 1200],
    <span class="s">"owner"</span>: {<span class="s">"name"</span>: <span class="s">"田中"</span>, <span class="s">"team"</span>: <span class="s">"design"</span>},
}

<span class="k">with</span> <span class="f">open</span>(<span class="s">"settings.json"</span>, <span class="s">"w"</span>, <span class="n">encoding</span>=<span class="s">"utf-8"</span>) <span class="k">as</span> <span class="n">f</span>:
    <span class="n">json</span>.<span class="f">dump</span>(<span class="n">settings</span>, <span class="n">f</span>, <span class="n">indent</span>=2, <span class="n">ensure_ascii</span>=<span class="k">False</span>)

<span class="k">with</span> <span class="f">open</span>(<span class="s">"settings.json"</span>, <span class="n">encoding</span>=<span class="s">"utf-8"</span>) <span class="k">as</span> <span class="n">f</span>:
    <span class="n">data</span> = <span class="n">json</span>.<span class="f">load</span>(<span class="n">f</span>)

<span class="f">print</span>(<span class="n">data</span>[<span class="s">"sizes"</span>][0])          <span class="c"># 800</span>
<span class="f">print</span>(<span class="n">data</span>[<span class="s">"owner"</span>][<span class="s">"team"</span>])     <span class="c"># design</span>
<span class="f">print</span>(<span class="n">data</span>.<span class="f">get</span>(<span class="s">"quality"</span>, 85))   <span class="c"># 85, because the key is missing</span>'''
  ) + """
  """ + ann([
    ("<code>indent=2</code>","Puts each item on its own line, so a person can read the file. Without it everything is on one long line. The data is the same."),
    ("<code>ensure_ascii</code>","Set it to <code>False</code> and Japanese stays readable in the file. Otherwise each letter is stored as a code like <code>\\u7530</code>. Python reads both correctly."),
    ("<code>[&quot;owner&quot;][&quot;team&quot;]</code>","One step for each layer. Read it left to right: take the owner, then take the team."),
    ("<code>get</code>","For keys that may be missing, exactly as in 3.4. Settings files grow over time, and an old one will not have the new key."),
  ]) + """
  <p>Now a real one. This is <code>scripts.json</code>, the file that builds your My Scripts page, cut down to one entry:</p>
  """ + code("scripts.json, shortened",
  '''{
  <span class="s">"title"</span>: <span class="s">"My Scripts"</span>,
  <span class="s">"scripts"</span>: [
    {
      <span class="s">"id"</span>: <span class="s">"02_bat_converter"</span>,
      <span class="s">"title"</span>: <span class="s">"bat_file_converter_R002.py"</span>,
      <span class="s">"concepts"</span>: [<span class="s">"string methods"</span>, <span class="s">"with open(...)"</span>, <span class="s">"list comprehension"</span>]
    }
  ]
}'''
  ) + """
  """ + code("read_scripts.py",
  '''<span class="k">import</span> <span class="n">json</span>

<span class="k">with</span> <span class="f">open</span>(<span class="s">"scripts.json"</span>, <span class="n">encoding</span>=<span class="s">"utf-8"</span>) <span class="k">as</span> <span class="n">f</span>:
    <span class="n">data</span> = <span class="n">json</span>.<span class="f">load</span>(<span class="n">f</span>)

<span class="k">for</span> <span class="n">script</span> <span class="k">in</span> <span class="n">data</span>[<span class="s">"scripts"</span>]:
    <span class="f">print</span>(<span class="n">script</span>[<span class="s">"title"</span>], <span class="f">len</span>(<span class="n">script</span>[<span class="s">"concepts"</span>]))'''
  ) + """
  <p>When a file is new to you, do not guess its shape. Print <code>type(data)</code>, then <code>data.keys()</code> if it is a dictionary or <code>data[0]</code> if it is a list, and go one layer deeper each time.</p>
  """ + src("nb","This is the real file behind your My Scripts page. When you rebuild a script and want it listed, you add one more entry here. The page is only a loop over this list."),

 s4=matcher([
  ("A website sent you JSON as a string, and you want a dictionary.",
   [("a","json.load"),("b","json.loads"),("c","json.dumps")],"b"),
  ("Write a dictionary into a file you have already opened.",
   [("a","json.dump"),("b","json.dumps"),("c","json.load")],"a"),
  ("Read a key that older files do not have.",
   [("a","data[&quot;quality&quot;]"),("b","data.quality"),("c","data.get(&quot;quality&quot;, 85)")],"c"),
 ]),

 s5=quiz(
  "Out to text and straight back. What does this print?",
  code("keys.py",
  '''<span class="k">import</span> <span class="n">json</span>

<span class="n">stock</span> = {1: <span class="s">"bolt"</span>, 2: <span class="s">"nut"</span>}
<span class="n">back</span> = <span class="n">json</span>.<span class="f">loads</span>(<span class="n">json</span>.<span class="f">dumps</span>(<span class="n">stock</span>))
<span class="f">print</span>(<span class="n">back</span>.<span class="f">get</span>(1))'''),
  [("a","bolt"),
   ("b","None"),
   ("c","It raises TypeError.")],
  "b",
  "<strong>None.</strong> In JSON a key is always a string. <code>dumps</code> turned <code>1</code> into <code>&quot;1&quot;</code> without a word, and <code>loads</code> had no way to know it was ever a number. So <code>back</code> has the keys <code>&quot;1&quot;</code> and <code>&quot;2&quot;</code>, and there is no <code>1</code>.<p style=\"margin:10px 0 0\">Tuples have the same problem. They go out as lists and come back as lists.</p><p style=\"margin:10px 0 0\">Use string keys from the start if the data will be saved. If you need numbers, convert them back when you load: <code>{int(k): v for k, v in back.items()}</code>.</p>"),

 s6=mistakes([
  ("💥","Emptying the file, then failing to fill it","<code>open</code> with <code>&quot;w&quot;</code> empties the file first. If <code>json.dump</code> then meets something it cannot save, such as a <code>Path</code> or a date, it raises <code>TypeError</code> and leaves you half a file. Make the text first with <code>dumps</code>, and open the file only when that has worked."),
  ("✍️","Writing JSON as if it were Python","Single quotes, <code>True</code> with a capital, a comma after the last item, or a comment: Python accepts all of them, and JSON accepts none. You get <code>JSONDecodeError</code> with a line and a column number. Look there, and just before it."),
  ("🔀","Mixing up <code>load</code> and <code>loads</code>","Give <code>json.loads</code> a file name and it tries to read the name itself as JSON, and fails at the first character. It wants the text. <code>json.load</code> wants the open file. Neither one takes a file name."),
 ]),

 s7="""<p>As before, each one makes its own file, so it runs right here.</p>
  """ + exercises([
  ("Easy","Make a dictionary with your name, a number and a list of three things you are learning. Save it to <code>me.json</code> with <code>indent=2</code>. Print the file as text to see its shape, then load it and print only the second thing in the list."),
  ("Medium","Make a list of three parts, each with a code, a quantity and a list of sizes. Save it. Load it again, add a size to one part, lower the quantity of another, and save it back. Then load it once more and print each code with how many sizes it has."),
  ("Stretch","Write <code>load_settings(path)</code> that always gives back a usable dictionary. If the file is missing, return the defaults. If it is damaged, print a warning and return the defaults. If it is good but a key is missing, fill that key in. Test all three, with a file you break on purpose."),
 ]),

 s8=recap("What to carry forward",[
  "A table goes in a CSV. <b>Lists inside records</b> go in JSON.",
  "With an <b>s</b> it is a string: <code>dumps</code> and <code>loads</code>. Without it, an <b>open file</b>.",
  "Save with <code>indent=2, ensure_ascii=False</code> so <b>people can read it</b>.",
  "Reach in <b>one layer at a time</b>, and use <code>get</code> for keys that may be missing.",
  "Keys come back as <b>strings</b>, and tuples come back as lists.",
  "Make the text <b>before</b> you open the file with <code>&quot;w&quot;</code>.",
 ]),
),
]
