/* Scripts with the window text cmd.exe gives for them. bat-sim.cjs checks the simulator against `out`;
   bat-sim-windows.cjs runs the same scripts in the real cmd.exe and checks that `out` is true.
   Every script lives in C:\Work. `drive` is what is in that folder, `input` what the reader types, `after` files to compare. */
const off = '@echo off\n';
module.exports = [
  { name: 'commands are shown until echo off', src: 'echo one\n@echo two\n@echo off\necho three', out: ['', 'C:\\Work>echo one ', 'one', 'two', 'three'] },
  { name: 'echo keeps spaces, echo. is an empty line', src: off + 'echo   a  b\necho.\necho.x\necho', out: ['  a  b', '', 'x', 'ECHO is off.'] },
  { name: 'variables, any capitals', src: off + 'set Name=Bob\necho Hi %NAME%, %name%!\necho [%nothing%]', out: ['Hi Bob, Bob!', '[]'] },
  { name: 'spaces round = belong to the name and value', src: off + 'set x = 5\necho [%x%] [%x %]', out: ['[] [ 5]'] },
  { name: 'quoted set', src: off + 'set "a=1 & 2" \nset b="q"\necho "%a%" %b%', out: ['"1 & 2" "q"'] },
  { name: 'clearing a variable', src: off + 'set a=1\nset a=\nif defined a (echo yes) else echo no', out: ['no'] },
  { name: 'slices and replacing', src: off + 'set s=Hello World\necho %s:~0,5%/%s:~-5%/%s:~2,-3%/%s:o=0%/%s:*o=X%/%s:l=%', out: ['Hello/World/llo Wo/Hell0 W0rld/X World/Heo Word'] },
  { name: 'slice of an empty variable', src: off + 'echo %none:~0,3%', out: ['~0,3'] },
  { name: 'percent signs', src: off + 'echo 100%% 5%', out: ['100% 5'] },
  { name: 'set /a', src: off + 'set /a a=2+3*4, b=(2+3)*4, c=-7/2, d=17%%5\nset /a a+=1\necho %a% %b% %c% %d%\nset /a e=0x1F, f=010, g=nope+1\necho %e% %f% %g%', out: ['15 20 -3 2', '31 8 1'] },
  { name: 'set /a bits and minus', src: off + 'set /a "a=6&3, b=6|1, c=6^3, d=1<<4, e=~5, f=!0, g=!7"\necho %a% %b% %c% %d% %e% %f% %g%', out: ['2 7 5 16 -6 1 0'] },
  { name: 'set /a wraps at 32 bits', src: off + 'set /a x=2147483647+1\necho %x%', out: ['-2147483648'] },
  { name: 'set /a by zero', src: off + 'set x=9\nset /a x=5/0\necho %x%', out: ['Divide by zero error.', '9'] },
  { name: 'set /a 08', src: off + 'set /a x=08+1', out: ['Invalid number.  Numeric constants are either decimal (17),', 'hexadecimal (0x11), or octal (021).'] },
  { name: 'set lists by first letters', src: off + 'set zzb=2\nset zza=1\nset zz\nset zzq', out: ['zza=1', 'zzb=2', 'Environment variable zzq not defined'] },
  { name: 'set /p', src: off + 'set /p "n=Name: "\necho Hi %n%', input: ['Bob'], out: ['Name: Hi Bob'] },
  { name: 'set /p with nothing typed keeps the old value', src: off + 'set n=old\nset /p n=Name: \necho %n% %errorlevel%', input: [''], out: ['Name: old 1'] },
  { name: 'set /p from a file, and as a line without an end', src: off + 'set /p x=<a.txt\necho %x%\n<nul set /p =one \necho two', drive: { 'a.txt': 'first\nsecond\n' }, out: ['first', 'one two'] },
  { name: 'if ==, not, /i', src: off + 'if a==a echo 1\nif a==A echo 2\nif /i a==A echo 3\nif not a==b echo 4\nif "a b"=="a b" echo 5', out: ['1', '3', '4', '5'] },
  { name: 'numbers and quoted numbers', src: off + 'if 10 GTR 9 echo number\nif "10" GTR "9" (echo x) else (echo text)\nif 007 EQU 7 echo same', out: ['number', 'text', 'same'] },
  { name: 'if takes the whole line', src: off + 'if 1==2 echo a & echo b\necho c', out: ['c'] },
  { name: 'else on the same line only', src: off + 'if 1==2 (\n  echo a\n) else if 2==2 (\n  echo b\n) else (\n  echo c\n)', out: ['b'] },
  { name: 'an empty variable in IF stops the script', src: off + 'if %none%==yes echo a\necho never', out: ['echo was unexpected at this time.'] },
  { name: 'the same with a block', src: off + 'if %none%==yes (\n echo a\n)\necho never', out: ['( was unexpected at this time.'] },
  { name: 'if exist', src: off + 'if exist a.txt echo file\nif exist logs\\ echo folder\nif exist *.txt echo some\nif not exist b.txt echo none', drive: { 'a.txt': 'x', logs: {} }, out: ['file', 'folder', 'some', 'none'] },
  { name: 'errorlevel is "or more"', src: off + 'cmd /c exit 2\nif errorlevel 1 echo one\nif errorlevel 3 echo three\necho %errorlevel%', programs: { cmd: (a) => +a[2] }, out: ['one', '2'] },
  { name: '&& || and &', src: off + 'echo a&echo b\ncd nowhere 2>nul && echo yes || echo no\ncd . && echo ok || echo bad', out: ['a', 'b', 'no', 'ok '] },
  { name: 'a block is filled in before it runs', src: off + 'set n=1\nif 1==1 (\n set n=2\n echo %n%\n)\necho %n%', out: ['1', '2'] },
  { name: 'delayed expansion', src: off + 'setlocal enabledelayedexpansion\nset n=0\nfor %%i in (a b c) do (\n set /a n+=1\n echo !n! %%i %n%\n)\necho !n!', out: ['1 a 0', '2 b 0', '3 c 0', '3'] },
  { name: 'delayed slices and lone !', src: off + 'setlocal enabledelayedexpansion\nset s=abcdef\nset k=2\nfor %%k in (2) do echo !s:~%%k,2! wow!', out: ['cd wow'] },
  { name: 'setlocal and endlocal', src: off + 'set a=1\nsetlocal\nset a=2\necho %a%\nendlocal\necho %a%', out: ['2', '1'] },
  { name: 'for /l up, down and none', src: off + 'for /l %%i in (1,2,5) do echo %%i\nfor /l %%i in (3,-1,2) do echo %%i\nfor /l %%i in (5,1,1) do echo never', out: ['1', '3', '5', '3', '2'] },
  { name: 'for over words and quotes', src: off + 'for %%a in (one,two "three 4") do echo [%%a] [%%~a]', out: ['[one] [one]', '[two] [two]', '["three 4"] [three 4]'] },
  { name: 'for over files', src: off + 'for %%f in (*.txt) do echo %%f %%~nf %%~xf %%~dpnxf %%~zf', drive: { 'b.txt': '12345', 'a.txt': 'x', 'c.log': '' }, out: ['a.txt a .txt C:\\Work\\a.txt 1', 'b.txt b .txt C:\\Work\\b.txt 5'] },
  { name: 'for /d', src: off + 'for /d %%d in (*) do echo %%d', drive: { one: {}, two: {}, 'x.txt': '' }, out: ['one', 'two'] },
  { name: 'for /f on a file', src: off + 'for /f "skip=1 tokens=1,3* delims=," %%a in (d.csv) do echo %%a-%%b-%%c', drive: { 'd.csv': 'h1,h2\na,b,c,d,e\n;skipped\n\nx,,y,z\n' }, out: ['a-c-d,e', 'x-z-'] },
  { name: 'for /f on text and on a command', src: off + 'for /f "tokens=2" %%a in ("one two three") do echo %%a\nfor /f "delims=" %%a in (\'echo big cat\') do echo %%a!', out: ['two', 'big cat!'] },
  { name: 'loops inside loops', src: off + 'for %%a in (1 2) do for %%b in (x y) do echo %%a%%b', out: ['1x', '1y', '2x', '2y'] },
  { name: 'for with one % stops the script', src: off + 'for %i in (1 2) do echo %i', out: ['i was unexpected at this time.'] },
  { name: 'loops are shown when echo is on', src: 'for %%i in (1 2) do @echo %%i', out: ['', 'C:\\Work>for %i in (1 2) do @echo %i ', '1', '2'] },
  { name: 'goto, forwards and back', src: off + 'set n=0\n:again\nset /a n+=1\necho %n%\nif %n% LSS 3 goto again\ngoto end\necho never\n:end\necho done', out: ['1', '2', '3', 'done'] },
  { name: 'goto a missing label', src: off + 'goto nowhere\necho never', out: ['The system cannot find the batch label specified - nowhere'] },
  { name: 'call a label', src: off + 'call :add 2 3\necho %sum%\ncall :add 10 "20"\necho %sum% %errorlevel%\ngoto :eof\n:add\nset /a sum=%1+%~2\nexit /b 7', out: ['5', '30 7'] },
  { name: 'arguments', src: off + 'echo %1/%~2/%3/%*\nshift\necho %1/%0', args: ['a', '"b c"'], out: ['a/b c//a "b c"', '"b c"/a'] },
  { name: 'where the script is', src: off + 'echo %~dp0 %~nx0 %~n0', out: ['C:\\Work\\ script.bat script'] },
  { name: 'calling another script', src: off + 'call two.bat x\necho back %v%\ntwo y\necho never', drive: { 'two.bat': '@set v=%1\n@echo in %1\n' }, out: ['in x', 'back x', 'in y'] },
  { name: 'call fills in twice', src: off + 'set a=b\nset b=deep\ncall echo %%%a%%%', out: ['deep'] },
  { name: 'exit /b at the top ends the script', src: off + 'echo a\nexit /b 4\necho b', out: ['a'] },
  { name: 'comments', src: off + 'rem echo no\n:: echo no\necho a & rem b & echo c', out: ['a '] },
  { name: 'escaping', src: off + 'echo a ^& b ^> c ^^ "d ^& e"\necho one ^\ntwo', out: ['a & b > c ^ "d ^& e"', 'one two'] },
  { name: 'pause', src: off + 'pause\necho after\npause >nul\necho end', input: ['', ''], out: ['Press any key to continue . . . ', 'after', 'end'] },
  { name: 'writing files', src: off + 'echo one> a.txt\necho two >> a.txt\n(echo three\necho four)>>a.txt\ntype a.txt', out: ['one', 'two ', 'three', 'four'], after: ['a.txt'] },
  { name: 'nul and 2>&1', src: off + 'echo hidden>nul\ntype no.txt 2>nul\ntype no.txt >all.txt 2>&1\ntype all.txt', out: ['The system cannot find the file specified.'] },
  { name: 'a digit before > is a channel', src: off + 'set n=5\necho n is %n%>a.txt\ntype a.txt', out: ['n is '] },
  { name: 'pipes', src: off + 'type a.txt | find "err"\necho %errorlevel%\ntype a.txt | find /c "o"\necho x| findstr y\necho %errorlevel%', drive: { 'a.txt': 'ok one\nerr two\nnone\n' }, out: ['err two', '0', '3', '1'] },
  { name: 'find in a file', src: off + 'find "b" a.txt\nfind /i /n "B" a.txt\nfind "zz" a.txt >nul\necho %errorlevel%', drive: { 'a.txt': 'abc\nxyz\nbcd\n' }, out: ['', '---------- A.TXT', 'abc', 'bcd', '', '---------- A.TXT', '[1]abc', '[3]bcd', '1'] },
  { name: 'findstr', src: off + 'findstr "abc xyz" a.txt\nfindstr /n /r "^b" a.txt\nfindstr /c:"d e" *.txt\nfindstr /v /i "B" a.txt', drive: { 'a.txt': 'abc\nxyz\nbd e\n' }, out: ['abc', 'xyz', '3:bd e', 'a.txt:bd e', 'xyz'] },
  { name: 'folders', src: off + 'md a\\b\\c\nmd a\ncd a\\b\ncd\ncd ..\\..\nrd a\nrd /s /q a\nif not exist a echo gone\ncd zz', out: ['A subdirectory or file a already exists.', 'C:\\Work\\a\\b', 'The directory is not empty.', 'gone', 'The system cannot find the path specified.'] },
  { name: 'pushd and popd', src: off + 'pushd a\ncd\npopd\ncd', drive: { a: {} }, out: ['C:\\Work\\a', 'C:\\Work'] },
  { name: 'copy', src: off + 'copy a.txt b.txt\ncopy *.txt logs\ncopy no.txt x.txt\ndir /b logs', drive: { 'a.txt': 'A', logs: {} }, out: ['        1 file(s) copied.', 'a.txt', 'b.txt', '        2 file(s) copied.', 'The system cannot find the file specified.', 'a.txt', 'b.txt'] },
  { name: 'copy into a folder that is not there', src: off + 'copy a.txt no\\\necho %errorlevel%', drive: { 'a.txt': 'A' }, out: ['The system cannot find the path specified.', '        0 file(s) copied.', '1'] },
  { name: 'move: rename, then into', src: off + 'move B CDE\nmove a.txt CDE\nmove no.txt CDE\ndir /b /s', drive: { 'a.txt': 'A', B: { 'in.txt': '' } }, out: ['        1 dir(s) moved.', '        1 file(s) moved.', 'The system cannot find the file specified.', 'C:\\Work\\CDE', 'C:\\Work\\script.bat', 'C:\\Work\\CDE\\a.txt', 'C:\\Work\\CDE\\in.txt'] },
  { name: 'ren', src: off + 'ren a.txt b.txt\nren b.txt sub\\c.txt\nren no.txt x.txt\nren *.log *.old\ndir /b', drive: { 'a.txt': 'A', '1.log': '', '2.log': '' }, out: ['The syntax of the command is incorrect.', 'The system cannot find the file specified.', '1.old', '2.old', 'b.txt', 'script.bat'] },
  { name: 'ren to a name that is taken', src: off + 'ren a.txt b.txt', drive: { 'a.txt': '', 'b.txt': '' }, out: ['A duplicate file name exists, or the file', 'cannot be found.'] },
  { name: 'del', src: off + 'del no.txt\necho %errorlevel%\ndel *.log\ndel /s /q *.tmp\ndir /b /s', drive: { 'a.log': '', 'b.log': '', x: { 'c.tmp': '' } }, out: ['Could Not Find C:\\Work\\no.txt', '0', 'Deleted file - C:\\Work\\x\\c.tmp', 'C:\\Work\\script.bat', 'C:\\Work\\x'] },
  { name: 'read-only and hidden files', src: off + 'attrib +r a.txt\nattrib +h b.txt\ndel a.txt\ndir /b *.txt\ndir /b /a *.txt\nattrib a.txt\nattrib -r a.txt\ndel a.txt\nif not exist a.txt echo gone', drive: { 'a.txt': '', 'b.txt': '' }, out: ['C:\\Work\\a.txt', 'Access is denied.', 'a.txt', 'a.txt', 'b.txt', 'A    R               C:\\Work\\a.txt', 'gone'] },
  { name: 'dir with nothing to show', src: off + 'dir /b *.zip\necho %errorlevel%', out: ['File Not Found', '1'] },
  { name: 'xcopy', src: off + 'xcopy /e /i src dst\ndir /b /s dst', drive: { src: { 'a.txt': 'A', sub: { 'b.txt': 'B' } } }, out: ['src\\a.txt', 'src\\sub\\b.txt', '2 File(s) copied', 'C:\\Work\\dst\\a.txt', 'C:\\Work\\dst\\sub', 'C:\\Work\\dst\\sub\\b.txt'] },
  { name: 'sort and more', src: off + 'sort a.txt\ntype a.txt | sort /r', drive: { 'a.txt': 'b\nA\nc\n' }, out: ['A', 'b', 'c', 'c', 'b', 'A'] },
  { name: 'a word that is not a command', src: off + 'nosuchthing 1\necho %errorlevel%', out: ["'nosuchthing' is not recognized as an internal or external command,", 'operable program or batch file.', '9009'] },
  { name: 'an extra ) and a lone else', src: off + ')\necho a', out: ['a'] },
  { name: 'choice', src: off + 'choice /c abc /m "Pick"\necho %errorlevel%', input: ['b'], out: ['Pick [A,B,C]?B', '2'] }
];
/* The scripts of Modules 02 and 03 too. `out` is what the simulator says, modules.cjs checks that against the pages, and cmd.exe checks it for real.
   Left out: envinfo.bat, because names and folders differ on every PC. */
const fs = require('fs'), M = __dirname + '/../The Modules/'; require(M + 'bat-sim.js');
const lesson = (f) => { const h = fs.readFileSync(M + f, 'utf8'); return new Function(h.slice(h.indexOf('const BRIEF = ['), h.indexOf('const MC = {}')) + 'return { STEPS, PRAC, TEST };')(); };
const add = (name, src, sim, input) => {
  const c = { name, src, args: (sim || {}).args, drive: ((sim || {}).drive || {}).Work, input: input || [] }, s = BAT_SIM.start(src, { path: 'C:\\Work\\script.bat', drive: { Work: c.drive || {} }, args: c.args, quietKeys: true });
  let v = s.run(), i = 0; while (!v.ended) { v = s.answer(c.input[i++]); v = s.run(); if (i > 9) throw new Error(name); }
  c.out = !v.out.length ? [] : v.out.map((l) => l.t).join('\n').replace(/\n$/, '').split('\n'); module.exports.push(c);
};
/* other: more ways through a script: [its number, what is typed, what is different on the PC] */
[['Module 02', lesson('Module 02 · Variables and Arguments.dc.html'), [[3, ['']]]],
  ['Module 03', lesson('Module 03 · Decision Making.dc.html'), [[1, ['YES']], [2, ['17']], [2, ['18']], [2, ['']], [4, [], { args: ['90'] }], [4, [], { args: ['12'] }], [7, [], { drive: { Work: { backup: {} } } }], [8, [], { args: [] }], [8, [], { args: ['"my notes.txt"'], drive: { Work: { 'my notes.txt': 'rice\n' } } }],
    [9, [], { drive: { Work: { 'notes.txt': 'rice\n' } } }], [10, ['']], [10, [], { drive: {} }], [10, [], { drive: { Work: { 'notes.txt': 'rice\n' } } }]]]
].forEach(([m, L, other]) => {
  L.STEPS.filter((s) => s.file !== 'envinfo.bat').forEach((s) => add(m + ' ' + s.file, s.src, s.sim, /set \/p/.test(s.src) ? ['Asha'] : []));
  other.forEach(([n, input, sim], i) => { const s = L.STEPS[n - 1]; add(m + ' ' + s.file + ' again ' + i, s.src, Object.assign({}, s.sim, sim), input); });
  L.PRAC.concat(L.TEST).forEach((q) => [q.code, q.src && q.ans].forEach((src, i) => src && add(m + ' ' + q.id + (i ? ' answer' : ''), src, q.sim, /set \/p|pause/.test(src) ? [''] : [])));
});
