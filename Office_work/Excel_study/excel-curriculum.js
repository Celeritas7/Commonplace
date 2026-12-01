/* Reviewed Excel curriculum and deterministic self-assessment.
   No DOM, storage, accounts, network, scenario lookup or executable lesson data.
   Keep released definitions/engines addressable when adding a new version. */
(function (global) {
  'use strict';
  const syntax = global.CommonplaceExcelFormulaSyntax;
  if (!syntax) throw Error('Load Excel formula syntax before the curriculum.');
  const clone = value => JSON.parse(JSON.stringify(value));
  function freeze(value) {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }
  function exact(records, ref, kind) {
    if (!ref || Object.getPrototypeOf(ref) !== Object.prototype ||
        Object.keys(ref).sort().join() !== 'id,version' ||
        typeof ref.id !== 'string' || !Number.isSafeInteger(ref.version))
      throw Error('An exact ' + kind + ' ID and version are required.');
    const found = records.find(item => item.id === ref.id && item.version === ref.version);
    if (!found) throw Error('Unsupported ' + kind + ' version.');
    return found;
  }
  const worksheet = fn => ({
    inputCells: ['B2', 'B3', 'B4'], outputCell: 'B5', range: 'B2:B4',
    formula: '=' + fn + '(B2:B4)',
  });
  const formulaFunctions = ['SUM', 'AVERAGE', 'COUNT', 'MIN', 'MAX'];
  const referenceLessons = [
    { id: 'relative-line-totals', title: 'Relative references — Line totals',
      concept: 'A reference without dollar signs, such as B3, moves by the same number of rows and columns as the copied formula. Multiply the quantity by its unit price, then copy the formula down so each product uses its own row.',
      task: 'Calculate every line total by multiplying quantity by unit price. Use relative references so copying down follows each product row.',
      question: '=B3*C3 in D3 is copied one row down to D4. Which formula results?',
      choices: ['=B4*C4', '=B3*C3', '=$B$3*$C$3'], answer: 0,
      explanation: 'Both references are relative, so their row numbers increase by one: =B4*C4.',
      worksheet: { sourceCell: 'D3', targetCells: ['D4', 'D5'],
        inputCells: ['B3', 'C3', 'B4', 'C4', 'B5', 'C5'], formula: '=B3*C3' } },
    { id: 'absolute-rate', title: 'Absolute references — One conversion rate',
      concept: 'An absolute reference locks both parts of a cell address: $F$2 keeps column F and row 2 fixed when a formula is copied. Multiply each JPY amount by the fictional PHP-per-JPY rate in F2; the amount changes row, but every formula keeps the same rate cell.',
      task: 'Convert every JPY amount to PHP with the one fictional rate in F2. Keep the amount relative and lock both parts of the rate reference.',
      question: '=B3*$F$2 in C3 is copied down to C4. Which formula results?',
      choices: ['=B4*F3', '=B4*$F$2', '=$B$3*$F$2'], answer: 1,
      explanation: 'B3 moves to B4. Both dollar signs in $F$2 keep the rate in the same cell.',
      worksheet: { sourceCell: 'C3', targetCells: ['C4', 'C5'],
        inputCells: ['B3', 'B4', 'B5', 'F2'], formula: '=B3*$F$2' } },
    { id: 'mixed-quotation', title: 'Mixed references — A quotation grid',
      concept: 'A mixed reference locks one part of the address. $B3 keeps the unit-price column B while its row can change. C$2 keeps the quantity row 2 while its column can change. Together they let one formula fill a quotation grid across and down.',
      task: 'Calculate both quantity options for both products. Lock the unit-price column and the quantity row so the formula copies across and down.',
      question: '=$B3*C$2 in C3 is copied to D4: one column right and one row down. Which formula results?',
      choices: ['=$B3*C$2', '=C4*D3', '=$B4*D$2'], answer: 2,
      explanation: 'The locked column B stays fixed, the relative row becomes 4, the relative column C becomes D, and locked row 2 stays fixed.',
      worksheet: { sourceCell: 'C3', targetCells: ['D3', 'C4', 'D4'],
        inputCells: ['B3', 'B4', 'C2', 'D2'], formula: '=$B3*C$2' } },
    { id: 'relative-unit-cost', title: 'Relative references — Cost per unit',
      concept: 'Divide a batch cost by the number of usable units to find cost per unit. The slash / means division. Relative references follow each batch when you copy down. Dividing by zero, including an empty denominator in this practice sheet, gives #DIV/0!.',
      task: 'Calculate cost per usable unit for all three batches. Divide the total cost by that row’s usable units, then copy down.',
      question: 'B3 is a batch cost of 3600 JPY and C3 contains 12 usable units. Which formula gives its cost per unit?',
      choices: ['=B3/C3', '=C3/B3', '=B3*C3'], answer: 0,
      explanation: '=B3/C3 divides 3600 JPY by 12 units, giving 300 JPY per unit. Reversing the operands changes the meaning.',
      worksheet: { sourceCell: 'D3', targetCells: ['D4', 'D5'],
        inputCells: ['B3', 'C3', 'B4', 'C4', 'B5', 'C5'], formula: '=B3/C3' } },
  ];
  const tableColumns = ['id', 'item', 'status', 'quantity', 'unitPrice', 'discount', 'shipDate'];
  const tableNumberColumns = ['quantity', 'unitPrice', 'discount', 'shipDate'];
  const tableFormats = ['general', 'integer', 'decimal', 'jpy', 'php', 'percent', 'date'];
  const tableStatuses = ['Ready', 'Reserved', 'Shipped'];
  const tableWorksheet = { range: 'A1:G7', rowCount: 6, columns: tableColumns };
  const tableLessons = [
    { id: 'number-formats', title: 'Number formats — Read business values',
      concept: 'A number format changes how a value appears, not the value stored in the cell. Show quantities as whole numbers, prices in their original currency, discounts as percentages and shipping dates as dates. Choosing a currency format does not convert an amount to another currency.',
      task: 'Format quantity as an integer, unit price in the example’s currency, discount as a percentage and ship date as a date. Keep the underlying values unchanged.',
      question: 'A discount cell stores 0.15. What does a percentage format display?',
      choices: ['15.0%', '0.15%', 'The stored value becomes 15'], answer: 0,
      explanation: 'This percentage format displays 0.15 as 15.0%. The stored value remains 0.15.',
      goal: { formats: { quantity: 'integer', unitPrice: 'scenario-currency', discount: 'percent', shipDate: 'date' } } },
    { id: 'create-table', title: 'Tables — Keep related records together',
      concept: 'An Excel table gives a related range a name, headers and table controls. Each row is one complete record. Include every column and all six records so a product’s identity, status, quantities, price and shipping date stay together.',
      task: 'Create the PracticeItems table over A1:G7, using the existing header row and banded rows. Keep every record and value.',
      question: 'Which range includes the seven headers and all six records in this worksheet?',
      choices: ['A2:G7', 'A1:G7', 'D1:D7'], answer: 1,
      explanation: 'A1:G7 includes the header row and all seven fields for each of the six records.',
      goal: { table: { name: 'PracticeItems', range: 'A1:G7', headers: true, banded: true } } },
    { id: 'sort-records', title: 'Sorting — Move complete records',
      concept: 'Sort quantities from smallest to largest to see low stock first. A numeric sort puts 2 before 10. Move the whole record, never only the quantity cells, so prices and dates remain attached to the same SKU. Editing a value does not automatically sort again.',
      task: 'Sort the full table by quantity, smallest to largest. Keep all six complete records visible and preserve their original values.',
      question: 'How should quantities 2, 10 and 6 appear in a smallest-to-largest numeric sort?',
      choices: ['10, 2, 6', '6, 2, 10', '2, 6, 10'], answer: 2,
      explanation: 'Numeric order is 2, 6, 10. Sorting complete records keeps every quantity with its original SKU and other fields.',
      goal: { sort: { column: 'quantity', direction: 'asc' } } },
    { id: 'filter-records', title: 'Filtering — Focus without deleting',
      concept: 'A filter hides records that do not match your conditions; it does not delete them. Conditions on different columns work together. Show only Ready records with at least 5 units, then clear the filter to see every record again. Reapply the filter after editing a value.',
      task: 'Show only Ready records with quantity at least 5. Use both conditions and keep every original record stored in the table.',
      question: 'With Status = Ready and Quantity at least 5, which record remains visible?',
      choices: ['Reserved, quantity 10', 'Ready, quantity 6', 'Ready, quantity 2'], answer: 1,
      explanation: 'Both conditions must be true. Ready with quantity 6 matches; the other records are hidden, not removed.',
      goal: { filters: { status: 'Ready', minimumQuantity: 5 } } },
    { id: 'validate-entry', title: 'Data validation — Prevent invalid entries',
      concept: 'Validation can restrict new entries to a list or a number range. This practice requires the exact status spelling Ready, Reserved or Shipped, and whole quantities from 0 to 10000. Applying a rule does not repair earlier invalid values. Check existing data separately; this practice blocks invalid edits while a rule is enabled.',
      task: 'Enable the status-list rule and the whole-number quantity rule. Confirm all current records satisfy both rules and preserve the original values.',
      question: 'What happens to an existing quantity of -2 when you add a rule requiring whole numbers from 0 to 10000?',
      choices: ['It is automatically changed to 0', 'The row is deleted', 'It remains and needs a separate correction'], answer: 2,
      explanation: 'Applying validation does not rewrite existing data. The earlier -2 remains invalid and needs to be corrected separately.',
      goal: { validation: { quantity: true, status: true } } },
  ];
  const decisionLesson = {
    id: 'if-minimum-target', title: 'IF — Decide whether a target is met',
    concept: 'IF checks a condition and returns one of two results. Use >= to include equality. Put text results inside double quotes. The same decision can respond to changing inputs without manually replacing the result.',
    task: 'For each row, return Ready when the recorded value is at least the minimum target; otherwise return Review.',
    question: 'Actual stock and the minimum target are both 5. What does IF(5>=5,"Ready","Review") return?',
    choices: ['Ready', 'Review', 'An error'], answer: 0,
    explanation: 'Greater than or equal to includes equality, so the condition is true and IF returns Ready.',
    worksheet: { inputCells: ['B2','C2','B3','C3','B4','C4'], outputCells: ['D2','D3','D4'],
      formula: '=IF(B2>=C2,"Ready","Review")' },
  };
  const conditionalLesson = {
    id: 'highlight-below-target', title: 'Conditional formatting — Highlight values below a target',
    concept: 'Conditional formatting changes how a cell looks when a rule is true. It does not change the stored value. A Less Than rule excludes a value equal to its threshold, and the formatting updates when a value changes.',
    task: 'Highlight only the values strictly below the given target, using a light red fill and dark red text. Apply the rule to the whole B2:B4 range.',
    question: 'A Less Than 5 rule is applied to values 4, 5 and 6. Which value is highlighted?',
    choices: ['4 only', '4 and 5', 'All three'], answer: 0,
    explanation: 'Only 4 is strictly less than 5. Equality does not qualify, and none of the underlying values changes.',
    worksheet: { inputCells: ['B2','B3','B4'], goal: { range: 'B2:B4', operator: 'lt', style: 'red' } },
  };
  const lookupLessons = [
    { id:'xlookup-exact', fn:'XLOOKUP', title:'XLOOKUP — Find a price by item code',
      concept:'XLOOKUP searches a range for a key and returns the corresponding value from another range. Exact matching is the default. A missing code returns #N/A; this is not a zero price.',
      task:'Use XLOOKUP in F2 to retrieve the amount for the code in E2 from the complete catalog.',
      question:'What does an exact XLOOKUP return when the code is absent and no fallback is supplied?',
      choices:['#N/A','The nearest price','Zero'], answer:0,
      explanation:'An absent exact match returns #N/A. Check the code or the catalog; do not treat the error as a price.',
      worksheet:{ formula:'=XLOOKUP(E2,A2:A4,C2:C4)', query:'E2', search:'A2:A4', returns:'C2:C4', output:'F2' } },
    { id:'vlookup-exact', fn:'VLOOKUP', title:'VLOOKUP — Find a price in a catalog',
      concept:'VLOOKUP searches the first column of its table range and returns a value from a column to its right. Column numbers count from the first column of the range. Use FALSE or 0 for an exact match.',
      task:'Use VLOOKUP in F2 to retrieve the amount for the code in E2 from the complete three-column catalog. Specify exact matching.',
      question:'For A2:C4, which column index retrieves the value in column C?',
      choices:['1','2','3'], answer:2,
      explanation:'A is column 1, B is 2, and C is 3 in that table. FALSE or 0 selects exact matching.',
      worksheet:{ formula:'=VLOOKUP(E2,A2:C4,3,FALSE)', query:'E2', search:'A2:A4', returns:'C2:C4', output:'F2' } },
  ];
  const summaryLessons = [
    { id:'sumif-status', fn:'SUMIF', title:'SUMIF — Add amounts for one status',
      concept:'SUMIF tests one range and adds corresponding numbers from a sum range. The rows must align. A criterion can reference a cell, so changing that cell updates the total.',
      task:'Add the amounts in D2:D7 for rows whose status in B2:B7 matches F2.',
      question:'SUMIF adds matching amounts, including a matching amount of zero. Does it count matching rows instead?',
      choices:['No, it adds their amounts','Yes, it counts rows','It always adds every amount'],answer:0,
      explanation:'SUMIF adds corresponding amounts. COUNTIF counts matches instead.',
      worksheet:{formula:'=SUMIF(B2:B7,F2,D2:D7)',output:'G2',sumRange:'D2:D7',pairs:[{range:'B2:B7',criterion:'F2'}]} },
    { id:'sumifs-status-group', fn:'SUMIFS', title:'SUMIFS — Add amounts meeting two conditions',
      concept:'SUMIFS puts the sum range first, followed by criteria-range/criterion pairs. All conditions must be true on the same row (AND). The two pairs can be supplied in either order.',
      task:'Add amounts in D2:D7 only when status matches F2 AND the group matches F3.',
      question:'A row matches the status but not the group. Does SUMIFS include it?',
      choices:['Yes','No','Only when its amount is zero'],answer:1,
      explanation:'Both conditions must be true on the same row. A status match alone is insufficient.',
      worksheet:{formula:'=SUMIFS(D2:D7,B2:B7,F2,C2:C7,F3)',output:'G2',sumRange:'D2:D7',
        pairs:[{range:'B2:B7',criterion:'F2'},{range:'C2:C7',criterion:'F3'}]} },
    { id:'countif-status', fn:'COUNTIF', title:'COUNTIF — Count matching records',
      concept:'COUNTIF counts cells that meet one criterion. It does not add monetary values or quantities. A matching record with a zero amount still counts as one.',
      task:'Count the records in B2:B7 whose status matches F2.',
      question:'Three rows match the status; their amounts are 10, 20 and 0. What does COUNTIF return?',
      choices:['30','2','3'],answer:2,
      explanation:'All three status cells match, including the row whose amount is zero. COUNTIF returns 3.',
      worksheet:{formula:'=COUNTIF(B2:B7,F2)',output:'G2',sumRange:null,pairs:[{range:'B2:B7',criterion:'F2'}]} },
  ];
  const pivotLessons = [
    {id:'pivot-group-total',title:'PivotTable — Total amounts by group',
      concept:'A PivotTable groups source records and summarizes their values. Put the destination or group field in Rows and Amount in Values, summarized by Sum. The grand total equals the sum of all source amounts.',
      task:'Show the sum of Amount for every group in Rows. Leave Columns empty and include all statuses.',
      question:'Which Values setting adds the amounts rather than counting the records?',
      choices:['Sum of Amount','Count of Record','Rows only'],answer:0,
      explanation:'Sum of Amount adds numeric amounts. Count of Record counts nonblank record labels, including records with zero amounts.',
      goal:{rows:'group',columns:'none',values:'sum-amount',filter:'all'}},
    {id:'pivot-status-count',title:'PivotTable — Count records by group and status',
      concept:'Rows and Columns form a cross-tab. Put Group in Rows, Status in Columns and Count of Record in Values. Each intersection counts records meeting both labels.',
      task:'Count records by group in Rows and status in Columns. Include all statuses. Count the record labels, not the amount.',
      question:'A matching record has a zero amount. Does Count of Record include it?',
      choices:['No','Yes, if its record label is nonblank','Only in a sum'],answer:1,
      explanation:'A nonblank record label counts as one record, even when the amount is zero.',
      goal:{rows:'group',columns:'status',values:'count-records',filter:'all'}},
    {id:'pivot-filtered-total',title:'PivotTable — Filter a grouped total',
      concept:'A report filter restricts the records summarized without deleting them from the source. Choose Ready in the Status filter, keep Group in Rows and sum Amount in Values. Refresh after source edits.',
      task:'Sum Amount by group in Rows for Ready records only. Leave Columns empty and use the Status report filter.',
      question:'After editing a source amount, how do you update an existing PivotTable?',
      choices:['Delete the original record','Manually overwrite the total','Refresh the PivotTable'],answer:2,
      explanation:'Refresh reads the current source data and recalculates the pivot. A report filter does not delete source records.',
      goal:{rows:'group',columns:'none',values:'sum-amount',filter:'Ready'}},
  ];
  const chartLessons=[
    {id:'chart-group-amounts',title:'Column chart — Compare group amounts',
      concept:'Summarize Amount by group before inserting a column chart. Use a zero baseline and label the unit; the height represents the amount, not the number of records.',
      task:'Build a column chart of total Amount by group for all statuses. Identify the group with the highest displayed value, or a tie if applicable.',
      question:'Why start a column chart value axis at zero?',choices:['To make differences look larger','To compare lengths without distorting the amounts','To remove zero-valued records'],answer:1,
      explanation:'A zero baseline makes the lengths proportional to the values.',goal:{type:'column',category:'group',measure:'sum-amount',filter:'all'}},
    {id:'chart-status-counts',title:'Bar chart — Compare record counts by status',
      concept:'Count nonblank record labels by status. A horizontal bar chart is useful for categories; its units are records even when amounts are present.',
      task:'Build a horizontal bar chart counting records by Status across all statuses. Identify the highest category, or a tie if applicable.',
      question:'What unit belongs on a record-count chart?',choices:['JPY','Percent','Records'],answer:2,
      explanation:'The measure is a count, not currency or a percentage.',goal:{type:'bar',category:'status',measure:'count-records',filter:'all'}},
    {id:'chart-ready-report',title:'Business report — Ready amounts by group',
      concept:'A filtered business report states its scope, measure and unit. Summarize only Ready records, keep the source intact, and compare the group totals. Refresh the report when data changes.',
      task:'Build a horizontal bar chart of total Amount by group for Ready records only. Identify the largest group, a tie or no matching records as appropriate.',
      question:'What should a report of Ready records disclose?',choices:['Its Ready filter and units','Only a grand total','A claim that all records were included'],answer:0,
      explanation:'A reader needs the filter, measure and unit to interpret the report correctly.',goal:{type:'bar',category:'group',measure:'sum-amount',filter:'Ready'}},
  ];
  const chartWorksheet={range:'A1:D7',fields:['record','status','group','amount']};
  const pivotWorksheet={range:'A1:D7',fields:['record','status','group','amount']};
  const importLesson={id:'preview-delimited-data',title:'Data import — Preview delimited text',
    concept:'Choose the delimiter and whether the first row contains headers, then preview the records before using them. This bounded preview keeps every cell as text, including leading-zero codes, spaces and numeric-looking values. Quoted fields can contain delimiters, line breaks and doubled quotation marks. Editing the source or settings makes an earlier preview stale.',
    task:'Preview the six original sample records in four columns. Choose the sample delimiter, use the first row as headers and create a fresh preview without changing any record values.',
    question:'A code is written as 00123 in the source. What should this text-preserving preview show?',
    choices:['123, because codes are numbers','00123, with the leading zeroes intact','A formula that recreates the code'],answer:1,
    explanation:'Importing as text preserves the source value 00123. This preview does not evaluate formulas or convert cell types.',
    goal:{headers:true,rows:6,columns:4,preserve_records:true}};
  const transformColumns=['Code','Description','Group','Units','Amount'];
  const transformLessons=[
    {id:'clean-imported-text',capability:'clean-text',title:'Clean data — Trim text and remove blank rows',
      concept:'Keep the imported source intact and transform a separate result. Trim removes whitespace only at the beginning and end of selected text values; it preserves spaces inside a description. Remove a row only when every value is empty after the selected trimming. A row with a missing quantity or amount still represents a record.',
      task:'Trim Description and Group, then remove the wholly blank row. Keep all five columns and every remaining value as Text. The six real records, including the record with missing numbers, must remain.',
      question:'A row has a code and description, but Units and Amount are empty. Should Remove blank rows delete it?',
      choices:['Yes, because two cells are empty','No, because the row still contains a record','Only if its amount is zero'],answer:1,
      explanation:'Remove blank rows removes a row only when every value is empty. Missing numbers and zero values do not make a whole record blank.',typed:false,shaped:false},
    {id:'convert-imported-types',capability:'convert-types',title:'Data types — Convert numbers explicitly',
      concept:'A type describes the stored value. Keep identifying codes as Text to preserve leading zeros. Convert Units to Whole number and Amount to Decimal number only after cleaning. This practice uses a decimal point with no thousands separators, accepts at most 15 significant digits within the safe numeric range, and reports conversion errors rather than guessing. Empty numeric cells become null (missing), while zero remains a number. Real Power Query also offers locale settings.',
      task:'Trim Description and Group and remove the wholly blank row. Keep Code, Description and Group as Text; convert Units to Whole number and Amount to Decimal number. Keep all five columns and six records. Inspect the missing values and the separate zero values.',
      question:'After an empty Amount cell is converted to Decimal number, what should it represent?',
      choices:['Zero, because the cell is blank','The previous row’s amount','Null, meaning a missing value'],answer:2,
      explanation:'A missing value becomes null. It must remain distinguishable from a recorded numeric zero.',typed:true,shaped:false},
    {id:'shape-imported-table',capability:'shape-table',title:'Transform a table — Filter rows and choose columns',
      concept:'Transformations run in a fixed order here: trim selected text, remove wholly blank rows, assign types, filter exact text, then keep columns. Filtering narrows the result without rewriting the source. Type conversion happens before filtering and column selection, so an invalid number cannot be hidden by excluding its row or column. Each result row retains its source row number.',
      task:'Apply the cleaning and numeric types from the previous lessons. Filter Group to the stated target group and keep Code, Description and Amount in that order. The result should contain three records in three columns, with the source unchanged.',
      question:'An invalid Amount belongs to a group you plan to filter out. What happens when this practice converts types before filtering?',
      choices:['Conversion reports the error before the filter can exclude the row','The invalid amount silently becomes zero','Filtering always hides conversion errors'],answer:0,
      explanation:'The fixed order converts every remaining source record before filtering. Correct the source or the type choice explicitly; the error is not silently discarded.',typed:true,shaped:true},
  ].map(item=>({...item,goal:{headers:true,sourceRows:7,sourceColumns:transformColumns,
    trimColumns:['Description','Group'],removeBlankRows:true,
    types:transformColumns.map(column=>({column,type:item.typed&&column==='Units'?'whole':item.typed&&column==='Amount'?'decimal':'text'})),
    filter:item.shaped?'first-group':'none',keepColumns:item.shaped?['Code','Description','Amount']:transformColumns}}));
  const combineLessons=[
    {id:'append-imported-tables',capability:'append',title:'Append tables — Add records by column name',
      concept:'Append places records from one table after records from another. It aligns exact column names, even when columns appear in a different order. The result contains every column from both tables. A field absent from one source becomes null; an empty field that exists in that source stays empty text. Duplicate records remain unless you explicitly remove them in a separate operation.',
      task:'Append the left source first, followed by the right source. Align fields by column name and preserve all six records, including the repeated right-source record. Inspect the five result columns and distinguish missing fields from empty text.',
      hint:'Import both sources, choose Append, and choose Left first. Compare Code and Units across the reordered right-source headers. Amount is absent from the right source and Note is absent from the left source.',
      question:'The right source has Code as its second column, while the left source has Code first. How should Append align the values?',
      choices:['By their positions in each table','By the exact column names','By sorting the values first'],answer:1,
      explanation:'Append aligns column names. Reordering a source column does not change which field its values belong to, and missing fields become null.',
      goal:{leftRows:3,rightRows:3,leftColumns:['Code','Description','Units','Amount'],rightColumns:['Description','Code','Note','Units'],
        config:{operation:'append',order:'left-first'}}},
    {id:'merge-left-outer',capability:'left-outer',title:'Merge tables — Keep every left record',
      concept:'A left outer merge keeps every record from the left table and brings in every matching right-table record. Select compatible key columns; their names can differ. This practice compares exact text, including case, spaces and empty text. Expanding two right matches repeats the left record twice. An unmatched left record remains, with null in each expanded field.',
      task:'Merge Code from the left source with ReferenceCode from the right source using Left outer. Expand Category and Location in that order. Keep both unmatched left records and every duplicate match; the result has eight rows and six columns.',
      hint:'Import both sources, choose Merge and Left outer, pair Code with ReferenceCode, then select Category and Location. The matching summary should show four matched left records, two unmatched left records and six matching pairs.',
      question:'One left record matches two right records. After expanding the merge, how many result rows represent that left record?',
      choices:['One, using the first right match','Zero, because the key is duplicated','Two, one for each right match'],answer:2,
      explanation:'Expansion preserves every match. It produces two result rows for that left record rather than silently choosing a single right record.',
      goal:{leftRows:6,rightRows:5,leftColumns:['Code','Description','Units','Amount'],rightColumns:['ReferenceCode','Category','Location'],
        config:{operation:'merge',join:'left',leftKey:'Code',rightKey:'ReferenceCode',expandColumns:['Category','Location']}}},
    {id:'merge-inner-matches',capability:'inner',title:'Merge tables — Keep matching records',
      concept:'An inner merge keeps matching pairs from the two tables. Unmatched records remain in the original source previews but do not appear in the result. Duplicate keys can create several matching pairs, so an inner result is not necessarily one row per left record. Check the matching summary and source-row trace before relying on the result.',
      task:'Merge Code with ReferenceCode using Inner. Expand Category and Location in that order. Keep all six matching pairs, including duplicate matches, and exclude the two unmatched left records from the result.',
      hint:'Choose Merge and Inner, pair Code with ReferenceCode, and expand Category and Location. Four left records match, but expansion produces six result rows. The unmatched right record is also excluded.',
      question:'Which records appear in an Inner merge after matching rows are expanded?',
      choices:['Every matching pair, including repeated-key matches','Every left record, whether it matches or not','Only the first matching record for each distinct key'],answer:0,
      explanation:'Inner keeps every matching pair. Unmatched records are excluded from the result, while duplicate matches still produce separate rows.',
      goal:{leftRows:6,rightRows:5,leftColumns:['Code','Description','Units','Amount'],rightColumns:['ReferenceCode','Category','Location'],
        config:{operation:'merge',join:'inner',leftKey:'Code',rightKey:'ReferenceCode',expandColumns:['Category','Location']}}},
  ];
  const capabilities = freeze([
    ...combineLessons.map(item=>({id:'excel.combine.'+item.capability+'.v1',version:1,
      kind:'data-combination',engine:'bounded-data-combine.v1'})),
    ...transformLessons.map(item=>({id:'excel.transform.'+item.capability+'.v1',version:1,
      kind:'data-transformation',engine:'bounded-data-transforms.v1'})),
    {id:'excel.import.preview-delimited-data.v1',version:1,kind:'data-import-preview',engine:'bounded-delimited-import.v1'},
    ...chartLessons.map(l=>({id:'excel.chart.'+l.id+'.v1',version:1,kind:'business-chart',engine:'bounded-business-chart.v1',worksheet:chartWorksheet})),
    ...pivotLessons.map(lesson=>({id:'excel.pivot.'+lesson.id+'.v1',version:1,
      kind:'pivot-table',engine:'bounded-pivot.v1',worksheet:pivotWorksheet})),
    ...summaryLessons.map(lesson=>({id:'excel.summary.'+lesson.id+'.v1',version:1,
      kind:'conditional-summary',engine:'bounded-conditional-summary.v1',worksheet:lesson.worksheet})),
    ...lookupLessons.map(lesson=>({ id:'excel.lookup.'+lesson.id+'.v1', version:1,
      kind:'lookup-formula', engine:'bounded-lookup.v1', worksheet:lesson.worksheet })),
    { id: 'excel.conditional.highlight-below-target.v1', version: 1, kind: 'conditional-formatting',
      engine: 'bounded-conditional.v1', worksheet: conditionalLesson.worksheet },
    { id: 'excel.decisions.if-minimum-target.v1', version: 1, kind: 'decision-formula',
      engine: 'bounded-if.v1', worksheet: decisionLesson.worksheet },
    { id: 'explanation.text.v1', version: 1, kind: 'explanation' },
    ...formulaFunctions.map(fn => ({
      id: 'excel.' + fn.toLowerCase() + '.b2-b4.v1', version: 1, kind: 'formula',
      fn, engine: 'bounded-aggregate.v1', worksheet: worksheet(fn),
      // Only this wire activity is accepted by today's central material schema.
      ...(fn === 'SUM' ? { activity_type: 'sum-column' } : {}),
    })),
    ...referenceLessons.map(lesson => ({
      id: 'excel.references.' + lesson.id + '.v1', version: 1,
      kind: 'reference-formula', engine: 'bounded-reference-arithmetic.v1',
      worksheet: lesson.worksheet,
    })),
    ...tableLessons.map(lesson => ({
      id: 'excel.tables.' + lesson.id + '.v1', version: 1,
      kind: 'business-table', engine: 'bounded-business-table.v1', worksheet: tableWorksheet,
    })),
    { id: 'excel.tables.create-table.v2', version: 2,
      kind: 'business-table', engine: 'bounded-business-table.v1', worksheet: tableWorksheet,
      table_name_max_length: 32 },
  ]);
  const runtimes = freeze([
    {id:'personal-data-combine',version:1,engine:'bounded-data-combine.v1',input_policy:'exact-text-tables',
      import_runtime:{id:'personal-data-import',version:1},operations:['append','merge'],joins:['left','inner'],
      limits:{rows:200,columns:40,bytes:262144},
      capabilities:['explanation.text.v1',...combineLessons.map(item=>'excel.combine.'+item.capability+'.v1')],
      lessons:combineLessons.map(item=>({id:item.id,version:1}))},
    {id:'personal-data-transforms',version:1,engine:'bounded-data-transforms.v1',input_policy:'explicit-text-and-number-types',
      import_runtime:{id:'personal-data-import',version:1},types:['text','whole','decimal'],
      steps:['trim','remove-blank-rows','convert-types','filter','keep-columns'],significant_digits:15,
      capabilities:['explanation.text.v1',...transformLessons.map(item=>'excel.transform.'+item.capability+'.v1')],
      lessons:transformLessons.map(item=>({id:item.id,version:1}))},
    {id:'personal-data-import',version:1,engine:'bounded-delimited-import.v1',input_policy:'exact-text',
      delimiters:[',',';','\t'],limits:{bytes:65536,rows:100,columns:20,cell_characters:1000},
      capabilities:['explanation.text.v1','excel.import.preview-delimited-data.v1'],
      lessons:[{id:'preview-delimited-data',version:1}]},
    {id:'personal-charts',version:1,engine:'bounded-business-chart.v1',
      capabilities:['explanation.text.v1',...chartLessons.map(l=>'excel.chart.'+l.id+'.v1')],
      lessons:chartLessons.map(l=>({id:l.id,version:1}))},
    {id:'personal-pivots',version:1,engine:'bounded-pivot.v1',
      capabilities:['explanation.text.v1',...pivotLessons.map(l=>'excel.pivot.'+l.id+'.v1')],
      lessons:pivotLessons.map(l=>({id:l.id,version:1}))},
    {id:'personal-conditional-summaries',version:1,engine:'bounded-conditional-summary.v1',
      input_policy:'exact-text-and-required-numbers',
      capabilities:['explanation.text.v1',...summaryLessons.map(l=>'excel.summary.'+l.id+'.v1')],
      lessons:summaryLessons.map(l=>({id:l.id,version:1}))},
    { id:'personal-lookups', version:1, engine:'bounded-lookup.v1',
      input_policy:'text-codes-and-numbers',
      capabilities:['explanation.text.v1',...lookupLessons.map(l=>'excel.lookup.'+l.id+'.v1')],
      lessons:lookupLessons.map(l=>({id:l.id,version:1})) },
    { id: 'personal-conditional-formatting', version: 1, engine: 'bounded-conditional.v1',
      input_policy: 'required-numbers',
      capabilities: ['explanation.text.v1', 'excel.conditional.highlight-below-target.v1'],
      lessons: [{ id: 'highlight-below-target', version: 1 }] },
    { id: 'personal-decisions', version: 1, engine: 'bounded-if.v1',
      input_policy: 'required-numbers',
      capabilities: ['explanation.text.v1', 'excel.decisions.if-minimum-target.v1'],
      lessons: [{ id: 'if-minimum-target', version: 1 }] },
    { id: 'personal-formulas', version: 1, engine: 'bounded-aggregate.v1',
      input_policy: 'numbers-or-blanks',
      // Pin this release; registering a future capability must not widen v1.
      capabilities: ['explanation.text.v1', 'excel.sum.b2-b4.v1',
        'excel.average.b2-b4.v1', 'excel.count.b2-b4.v1',
        'excel.min.b2-b4.v1', 'excel.max.b2-b4.v1'],
      lessons: [{ id: 'sum', version: 1 }, { id: 'average', version: 1 },
        { id: 'count', version: 1 }, { id: 'min', version: 1 }, { id: 'max', version: 1 }],
      shape_error: 'Three input cells are required.',
      formula_error: 'Use SUM, AVERAGE, COUNT, MIN or MAX on B2:B4. Keep each function name and cell reference together.' },
    { id: 'assigned-sum', version: 1, engine: 'bounded-aggregate.v1',
      input_policy: 'required-numbers',
      capabilities: ['explanation.text.v1', 'excel.sum.b2-b4.v1'],
      lessons: [{ id: 'sum', version: 1 }],
      shape_error: 'Enter a valid number in all three quantity cells.',
      formula_error: 'Enter a SUM formula for B2:B4. Keep SUM and each cell reference together.' },
    { id: 'personal-references', version: 1, engine: 'bounded-reference-arithmetic.v1',
      input_policy: 'arithmetic-cells', worksheet_bounds: { columns: 6, rows: 12 },
      operators: ['*', '/'],
      capabilities: ['explanation.text.v1',
        'excel.references.relative-line-totals.v1', 'excel.references.absolute-rate.v1',
        'excel.references.mixed-quotation.v1', 'excel.references.relative-unit-cost.v1'],
      lessons: [{ id: 'relative-line-totals', version: 1 }, { id: 'absolute-rate', version: 1 },
        { id: 'mixed-quotation', version: 1 }, { id: 'relative-unit-cost', version: 1 }],
      formula_error: 'Use two cell references from A1:F12 joined by * or /. Keep each reference and its dollar signs together.' },
    { id: 'personal-tables', version: 1, engine: 'bounded-business-table.v1',
      row_count: 6, columns: tableColumns, numeric_columns: tableNumberColumns,
      formats: tableFormats, statuses: tableStatuses,
      capabilities: ['explanation.text.v1', 'excel.tables.number-formats.v1',
        'excel.tables.create-table.v1', 'excel.tables.sort-records.v1',
        'excel.tables.filter-records.v1', 'excel.tables.validate-entry.v1'],
      lessons: [{ id: 'number-formats', version: 1 }, { id: 'create-table', version: 1 },
        { id: 'sort-records', version: 1 }, { id: 'filter-records', version: 1 },
        { id: 'validate-entry', version: 1 }] },
    { id: 'personal-tables', version: 2, engine: 'bounded-business-table.v1',
      row_count: 6, columns: tableColumns, numeric_columns: tableNumberColumns,
      formats: tableFormats, statuses: tableStatuses, table_name_max_length: 32,
      capabilities: ['explanation.text.v1', 'excel.tables.number-formats.v1',
        'excel.tables.create-table.v2', 'excel.tables.sort-records.v1',
        'excel.tables.filter-records.v1', 'excel.tables.validate-entry.v1'],
      lessons: [{ id: 'number-formats', version: 2 }, { id: 'create-table', version: 2 },
        { id: 'sort-records', version: 2 }, { id: 'filter-records', version: 2 },
        { id: 'validate-entry', version: 2 }] },
  ]);
  const rubrics = freeze([
    {id:'data-combine-foundations',version:1,engine:'data-combine-foundations.v1',
      runtime:{id:'personal-data-combine',version:1},criteria:['source-records','operation','settings','fresh-result']},
    {id:'data-transform-foundations',version:1,engine:'data-transform-foundations.v1',
      runtime:{id:'personal-data-transforms',version:1},criteria:['source-records','cleaning','types','shape','fresh-result']},
    {id:'data-import-foundations',version:1,engine:'data-import-foundations.v1',
      runtime:{id:'personal-data-import',version:1},criteria:['delimiter','headers','fresh-preview','source-records']},
    {id:'chart-foundations',version:1,engine:'chart-foundations.v1',runtime:{id:'personal-charts',version:1},
      criteria:['chart-type','category-field','measure','report-filter','chart-data','fresh-source','report-insight'],
      independent_criteria:['original-records']},
    {id:'pivot-foundations',version:1,engine:'pivot-foundations.v1',runtime:{id:'personal-pivots',version:1},
      criteria:['row-field','column-field','value-field','report-filter','pivot-output','fresh-source'],
      independent_criteria:['original-records']},
    {id:'conditional-summary-foundations',version:1,engine:'conditional-summary-foundations.v1',
      runtime:{id:'personal-conditional-summaries',version:1},
      criteria:['summary-function','criteria-ranges','criteria-references','sum-range','summary-result'],
      independent_criteria:['original-inputs']},
    { id:'lookup-foundations', version:1, engine:'lookup-foundations.v1',
      runtime:{id:'personal-lookups',version:1},
      criteria:['lookup-function','lookup-key','search-range','return-range','lookup-result'],
      independent_criteria:['original-inputs'] },
    { id: 'conditional-foundations', version: 1, engine: 'conditional-foundations.v1',
      runtime: { id: 'personal-conditional-formatting', version: 1 },
      criteria: ['rule-range', 'rule-operator', 'rule-threshold', 'rule-style', 'matched-cells'],
      independent_criteria: ['original-inputs'] },
    { id: 'decision-foundations', version: 1, engine: 'decision-foundations.v1',
      runtime: { id: 'personal-decisions', version: 1 },
      criteria_per_cell: ['decision-condition', 'decision-result'],
      independent_criteria: ['original-inputs'] },
    { id: 'formula-foundations', version: 1, engine: 'formula-foundations.v1',
      runtime: { id: 'personal-formulas', version: 1 },
      criteria: ['requested-formula', 'valid-calculation'],
      independent_criteria: ['original-inputs'] },
    { id: 'worksheet-criteria', version: 1, engine: 'worksheet-criteria.v1',
      response_limit: 512 },
    { id: 'assigned-practice', version: 1, engine: 'assigned-practice.v1',
      runtime: { id: 'assigned-sum', version: 1 },
      activities: ['guided-sum-v1', 'independent-match-v1',
        'independent-format-v1', 'independent-copy-v1'] },
    { id: 'reference-foundations', version: 1, engine: 'reference-foundations.v1',
      runtime: { id: 'personal-references', version: 1 },
      criteria_per_cell: ['reference-pattern', 'valid-calculation'],
      independent_criteria: ['original-inputs'] },
    { id: 'table-foundations', version: 1, engine: 'table-foundations.v1',
      runtime: { id: 'personal-tables', version: 1 },
      independent_criteria: ['original-records'] },
    { id: 'table-foundations', version: 2, engine: 'table-foundations.v2',
      runtime: { id: 'personal-tables', version: 2 },
      independent_criteria: ['original-records'] },
  ]);
  const lessonContent = [
    {id:"sum",fn:"SUM",title:"SUM — Add values",concept:"SUM adds numeric cells in a range. Empty cells are ignored; a zero is a number. Use SUM instead of typing a fixed total so Excel can recalculate when inputs change.",task:"Calculate the total",question:"Which formula adds all three numeric cells?",choices:["=SUM(B2:B4)","=COUNT(B2:B4)","=SUM(A2:A4)"],answer:0,explanation:"SUM(B2:B4) adds the numbers in column B from rows 2 through 4."},
    {id:"average",fn:"AVERAGE",title:"AVERAGE — Find the mean",concept:"AVERAGE adds the numeric cells and divides by the number of numeric cells. Blank cells do not contribute to the count, but zero does. A decimal answer is valid even for item counts.",task:"Find the average of the recorded values",question:"B2 contains 12, B3 is blank and B4 contains 6. What does AVERAGE(B2:B4) return?",choices:["6","9","18"],answer:1,explanation:"The sum is 18 and there are two numeric cells, so 18 ÷ 2 = 9."},
    {id:"count",fn:"COUNT",title:"COUNT — Count numeric cells",concept:"COUNT counts cells containing numbers, not the total quantity of items. A numeric zero counts as one cell. Blank cells and text in a referenced range are ignored.",task:"Count the entries with recorded numbers",question:"B2 contains 0, B3 is blank and B4 contains 5. What does COUNT(B2:B4) return?",choices:["5","1","2"],answer:2,explanation:"Zero and five are both numbers; only the blank is excluded."},
    {id:"min",fn:"MIN",title:"MIN — Find the smallest value",concept:"MIN returns the smallest numeric value in a range. It ignores blank cells. It does not tell you the corresponding product name; that requires a lookup or another method.",task:"Find the smallest recorded value",question:"Which formula finds the smallest numeric value in B2:B4?",choices:["=MIN(B2:B4)","=MAX(B2:B4)","=AVERAGE(B2:B4)"],answer:0,explanation:"MIN returns the smallest of the numeric entries."},
    {id:"max",fn:"MAX",title:"MAX — Find the largest value",concept:"MAX returns the largest numeric value in a range. It ignores blanks, and it works with negative numbers too. Use it to identify the highest quantity or cost.",task:"Find the largest recorded value",question:"The three recorded values are -7, -2 and -5. Which is MAX?",choices:["-7","-2","0"],answer:1,explanation:"-2 is the greatest number, even though all entries are negative."}
  ];
  const lessons = freeze([...combineLessons.map(item=>({...item,version:1,
    capability_id:'excel.combine.'+item.capability+'.v1',runtime:{id:'personal-data-combine',version:1},
    rubric:{id:'data-combine-foundations',version:1}})),...transformLessons.map(item=>({...item,version:1,
    capability_id:'excel.transform.'+item.capability+'.v1',runtime:{id:'personal-data-transforms',version:1},
    rubric:{id:'data-transform-foundations',version:1}})),{...importLesson,version:1,capability_id:'excel.import.preview-delimited-data.v1',
    runtime:{id:'personal-data-import',version:1},rubric:{id:'data-import-foundations',version:1}},
    ...chartLessons.map(item=>({...item,version:1,worksheet:chartWorksheet,
    capability_id:'excel.chart.'+item.id+'.v1',runtime:{id:'personal-charts',version:1},
    rubric:{id:'chart-foundations',version:1}})), ...pivotLessons.map(item=>({...item,version:1,worksheet:pivotWorksheet,
    capability_id:'excel.pivot.'+item.id+'.v1',runtime:{id:'personal-pivots',version:1},
    rubric:{id:'pivot-foundations',version:1}})), ...summaryLessons.map(item=>({...item,version:1,
    capability_id:'excel.summary.'+item.id+'.v1',runtime:{id:'personal-conditional-summaries',version:1},
    rubric:{id:'conditional-summary-foundations',version:1}})), ...lookupLessons.map(item=>({ ...item, version:1,
    capability_id:'excel.lookup.'+item.id+'.v1',runtime:{id:'personal-lookups',version:1},
    rubric:{id:'lookup-foundations',version:1} })), { ...conditionalLesson, version: 1,
    capability_id: 'excel.conditional.highlight-below-target.v1',
    runtime: { id: 'personal-conditional-formatting', version: 1 },
    rubric: { id: 'conditional-foundations', version: 1 },
  }, { ...decisionLesson, version: 1,
    capability_id: 'excel.decisions.if-minimum-target.v1',
    runtime: { id: 'personal-decisions', version: 1 },
    rubric: { id: 'decision-foundations', version: 1 },
  }, ...lessonContent.map(item => ({
    ...item, version: 1,
    capability_id: 'excel.' + item.id + '.b2-b4.v1',
    runtime: { id: 'personal-formulas', version: 1 },
    rubric: { id: 'formula-foundations', version: 1 },
    worksheet: worksheet(item.fn),
  })), ...referenceLessons.map(item => ({
    ...item, version: 1,
    capability_id: 'excel.references.' + item.id + '.v1',
    runtime: { id: 'personal-references', version: 1 },
    rubric: { id: 'reference-foundations', version: 1 },
  })), ...tableLessons.map(item => ({
    ...item, version: 1, capability_id: 'excel.tables.' + item.id + '.v1',
    runtime: { id: 'personal-tables', version: 1 },
    rubric: { id: 'table-foundations', version: 1 }, worksheet: tableWorksheet,
  })), ...tableLessons.map(item => ({
    ...item, version: 2,
    capability_id: 'excel.tables.' + item.id + (item.id === 'create-table' ? '.v2' : '.v1'),
    runtime: { id: 'personal-tables', version: 2 },
    rubric: { id: 'table-foundations', version: 2 }, worksheet: tableWorksheet,
  }))]);
  function resolveCapability(id) {
    const found = capabilities.find(item => item.id === id);
    if (!found) throw Error('Unsupported Excel capability.');
    return found;
  }
  const resolveLesson = ref => exact(lessons, ref, 'lesson');
  const resolveRuntime = ref => exact(runtimes, ref, 'runtime');
  const resolveRubric = ref => exact(rubrics, ref, 'rubric');
  function numeric(values, policy, shapeError = 'Three input cells are required.') {
    if (!Array.isArray(values) || values.length !== 3 ||
        Object.keys(values).length !== 3 ||
        ![0, 1, 2].every(i => Object.hasOwn(values, i)))
      throw Error(shapeError);
    if (!['required-numbers', 'numbers-or-blanks'].includes(policy))
      throw Error('Unsupported numeric input policy.');
    return values.flatMap(value => {
      const number = syntax.numericCell(value, { allowBlank: policy === 'numbers-or-blanks' });
      return number === null ? [] : [number];
    });
  }
  // Reviewed evaluator implementations; imported content never supplies functions.
  const aggregates = Object.freeze({
    SUM: values => values.reduce((sum, value) => sum + value, 0),
    AVERAGE: values => values.reduce((sum, value) => sum + value, 0) / values.length,
    COUNT: values => values.length,
    MIN: values => values.length ? Math.min(...values) : 0,
    MAX: values => values.length ? Math.max(...values) : 0,
  });
  function evaluateFormula(runtimeRef, formula, values) {
    const runtime = resolveRuntime(runtimeRef);
    if (runtime.engine !== 'bounded-aggregate.v1') throw Error('Unsupported formula engine.');
    const parsed = syntax.parse(formula);
    const capability = parsed && runtime.capabilities.map(resolveCapability)
      .find(item => item.kind === 'formula' && item.fn === parsed.fn &&
        item.worksheet.range === parsed.range && item.engine === runtime.engine);
    if (!capability) throw Error(runtime.formula_error);
    const numbers = numeric(values, runtime.input_policy, runtime.shape_error), fn = capability.fn;
    if (fn === 'AVERAGE' && !numbers.length) return { fn, result: null, error: '#DIV/0!' };
    return { fn, result: Number(aggregates[fn](numbers).toPrecision(15)), error: null };
  }
  // F2 is a separate bounded engine. Unlike the fixed-range F1 comparison,
  // its tokens retain both locks because copying depends on their positions.
  const referenceGap = '(?: |\\r\\n)*';
  const referenceToken = '\\$?[A-F]\\$?(?:1[0-2]|[1-9])';
  const referencePattern = new RegExp('^' + referenceGap + '=' + referenceGap +
    '(' + referenceToken + ')' + referenceGap + '([*/])' + referenceGap +
    '(' + referenceToken + ')' + referenceGap + '$', 'i');
  const plain = value => !!value && Object.getPrototypeOf(value) === Object.prototype;
  function referenceRuntime(ref) {
    const runtime = resolveRuntime(ref);
    if (runtime.engine !== 'bounded-reference-arithmetic.v1' || runtime.input_policy !== 'arithmetic-cells')
      throw Error('A reference practice runtime is required.');
    return runtime;
  }
  function referenceParts(token) {
    const match = /^(\$?)([A-F])(\$?)(1[0-2]|[1-9])$/.exec(token.toUpperCase());
    return { column: match[2].charCodeAt(0) - 64, row: Number(match[4]),
      columnAbsolute: match[1] === '$', rowAbsolute: match[3] === '$',
      address: match[2] + match[4], token: token.toUpperCase() };
  }
  function parseReferenceFormula(runtimeRef, formula) {
    const runtime = referenceRuntime(runtimeRef);
    if (typeof formula !== 'string' || formula.length > 80) return null;
    const match = referencePattern.exec(formula);
    if (!match || match[0].length !== formula.length || !runtime.operators.includes(match[2])) return null;
    const left = referenceParts(match[1]), right = referenceParts(match[3]);
    return { left, operator: match[2], right, canonical: '=' + left.token + match[2] + right.token };
  }
  function referenceLocation(address) {
    if (typeof address !== 'string') throw Error('Choose a cell inside A1:F12.');
    const match = /^([A-F])(1[0-2]|[1-9])$/i.exec(address);
    if (!match || match[0].length !== address.length) throw Error('Choose a cell inside A1:F12.');
    return { column: match[1].toUpperCase().charCodeAt(0) - 64, row: Number(match[2]) };
  }
  function copyReferenceFormula(runtimeRef, formula, fromCell, toCell) {
    const runtime = referenceRuntime(runtimeRef), parsed = parseReferenceFormula(runtimeRef, formula);
    if (!parsed) throw Error(runtime.formula_error);
    const from = referenceLocation(fromCell), to = referenceLocation(toCell);
    const shift = ref => {
      const column = ref.column + (ref.columnAbsolute ? 0 : to.column - from.column);
      const row = ref.row + (ref.rowAbsolute ? 0 : to.row - from.row);
      if (column < 1 || column > runtime.worksheet_bounds.columns || row < 1 || row > runtime.worksheet_bounds.rows)
        throw Error('Copy goes outside the A1:F12 practice sheet.');
      return (ref.columnAbsolute ? '$' : '') + String.fromCharCode(64 + column) +
        (ref.rowAbsolute ? '$' : '') + row;
    };
    return '=' + shift(parsed.left) + parsed.operator + shift(parsed.right);
  }
  function evaluateReferenceFormula(runtimeRef, formula, cells) {
    const runtime = referenceRuntime(runtimeRef), parsed = parseReferenceFormula(runtimeRef, formula);
    if (!parsed) throw Error(runtime.formula_error);
    if (!plain(cells)) throw Error('A worksheet cell map is required.');
    const cell = ref => Object.hasOwn(cells, ref.address) ? cells[ref.address] : '';
    const raw = [cell(parsed.left), cell(parsed.right)];
    if (raw.some(value => typeof value === 'string' && value.trim().startsWith('=')))
      throw Error('References to formula cells are outside this practice.');
    let numbers;
    try { numbers = raw.map(value => syntax.numericCell(value, { allowBlank: true }) ?? 0); }
    catch { return { result: null, error: '#VALUE!' }; }
    if (parsed.operator === '/' && numbers[1] === 0) return { result: null, error: '#DIV/0!' };
    const calculated = parsed.operator === '*' ? numbers[0] * numbers[1] : numbers[0] / numbers[1];
    if (!Number.isFinite(calculated)) return { result: null, error: '#NUM!' };
    return { result: Number(calculated.toPrecision(15)), error: null };
  }
  function referenceFormulaMatches(runtimeRef, actual, expected) {
    const a = parseReferenceFormula(runtimeRef, actual), b = parseReferenceFormula(runtimeRef, expected);
    if (!a || !b || a.operator !== b.operator) return false;
    return (a.left.token === b.left.token && a.right.token === b.right.token) ||
      (a.operator === '*' && a.left.token === b.right.token && a.right.token === b.left.token);
  }
  function gradeReferences(rubricRef, exercise, formulas, cells) {
    const rubric = resolveRubric(rubricRef);
    if (rubric.engine !== 'reference-foundations.v1') throw Error('A reference lesson rubric is required.');
    const lesson = resolveLesson({ id: exercise?.lesson?.id, version: exercise?.lesson?.version });
    const runtime = referenceRuntime(rubric.runtime);
    if (lesson.rubric.id !== rubric.id || lesson.rubric.version !== rubric.version ||
        !['guided', 'independent'].includes(exercise.mode) ||
        !runtime.lessons.some(ref => ref.id === lesson.id && ref.version === lesson.version) ||
        !runtime.capabilities.includes(lesson.capability_id))
      throw Error('Reference lesson and rubric do not match.');
    const worksheet = lesson.worksheet, baseline = exercise.values;
    if (!plain(baseline) || Object.keys(baseline).sort().join() !== worksheet.inputCells.slice().sort().join())
      throw Error('Reference exercise inputs do not match the lesson.');
    worksheet.inputCells.forEach(address => syntax.numericCell(baseline[address]));
    const submitted = plain(formulas) ? formulas : {}, input = plain(cells) ? cells : {};
    const outputs = [worksheet.sourceCell, ...worksheet.targetCells];
    const formulaAt = address => Object.hasOwn(submitted, address) ? submitted[address] : '';
    // A reference to a submitted formula cell must not be mistaken for a blank
    // cached output. Chained/circular formulas are outside this bounded engine.
    const current = { ...input, ...Object.fromEntries(outputs.map(address => [address, formulaAt(address)])) };
    const criteria = [], evaluated = {};
    for (const address of outputs) {
      const expected = copyReferenceFormula(rubric.runtime, worksheet.formula, worksheet.sourceCell, address);
      const actual = formulaAt(address);
      criteria.push({ id: 'reference-pattern:' + address,
        label: address + ' uses the required references and dollar-sign locks',
        passed: referenceFormulaMatches(rubric.runtime, actual, expected) });
      try { evaluated[address] = evaluateReferenceFormula(rubric.runtime, actual, current); }
      catch (error) { evaluated[address] = { result: null, error: error.message }; }
      criteria.push({ id: 'valid-calculation:' + address,
        label: address + ' calculates successfully for its entered formula',
        passed: evaluated[address].error === null });
    }
    if (exercise.mode === 'independent')
      criteria.push({ id: 'original-inputs', label: 'Original exercise inputs preserved',
        passed: worksheet.inputCells.every(address => Object.hasOwn(input, address) &&
          numberMatches(input[address], baseline[address])) });
    return { ...result(criteria), evaluated };
  }
  // F4A: compare two numeric cells and return one of two literal strings.
  // No eval, nested formulas, arbitrary cell ranges or executable lesson data.
  function decisionRuntime(ref) {
    const runtime = resolveRuntime(ref);
    if (runtime.engine !== 'bounded-if.v1') throw Error('An IF practice runtime is required.');
    return runtime;
  }
  const ifGap = '(?: |\\r\\n)*';
  const ifRef = '(\\$?[BC]\\$?[234])';
  const ifText = '"([A-Za-z][A-Za-z ]{0,23})"';
  const ifPattern = new RegExp('^' + ifGap + '=' + ifGap + 'IF\\(' + ifGap +
    ifRef + ifGap + '(>=|<=|<>|=|>|<)' + ifGap + ifRef + ifGap + ',' +
    ifGap + ifText + ifGap + ',' + ifGap + ifText + ifGap + '\\)' + ifGap + '$', 'i');
  function parseDecisionFormula(runtimeRef, formula) {
    decisionRuntime(runtimeRef);
    const match = typeof formula === 'string' && formula.length <= 128 && ifPattern.exec(formula);
    if (!match || match[0].length !== formula.length)
      throw Error('Use IF with two B2:C4 references, a comparison and two quoted text results. Keep tokens together.');
    const address = value => value.replaceAll('$', '').toUpperCase();
    return { left: address(match[1]), operator: match[2], right: address(match[3]),
      whenTrue: match[4], whenFalse: match[5] };
  }
  function evaluateDecisionFormula(runtimeRef, formula, cells) {
    const parsed = parseDecisionFormula(runtimeRef, formula);
    if (!plain(cells)) throw Error('Worksheet inputs are required.');
    const number = address => {
      if (!Object.hasOwn(cells, address)) throw Error('Missing input ' + address + '.');
      return syntax.numericCell(cells[address]);
    };
    const a = number(parsed.left), b = number(parsed.right);
    const condition = { '>=': a >= b, '<=': a <= b, '>': a > b,
      '<': a < b, '=': a === b, '<>': a !== b }[parsed.operator];
    return { condition, result: condition ? parsed.whenTrue : parsed.whenFalse };
  }
  function gradeDecision(rubricRef, exercise, formulas, cells) {
    const rubric = resolveRubric(rubricRef);
    if (rubric.engine !== 'decision-foundations.v1') throw Error('An IF lesson rubric is required.');
    const lesson = resolveLesson({ id: exercise?.lesson?.id, version: exercise?.lesson?.version });
    const runtime = decisionRuntime(rubric.runtime);
    if (lesson.rubric.id !== rubric.id || lesson.rubric.version !== rubric.version ||
        !runtime.lessons.some(ref => ref.id === lesson.id && ref.version === lesson.version) ||
        !runtime.capabilities.includes(lesson.capability_id) ||
        !['guided', 'independent'].includes(exercise.mode))
      throw Error('IF lesson and rubric do not match.');
    const { inputCells, outputCells } = lesson.worksheet;
    const baseline = exercise.values;
    if (!plain(baseline) || Object.keys(baseline).sort().join() !== inputCells.slice().sort().join())
      throw Error('IF exercise inputs do not match the lesson.');
    inputCells.forEach(address => syntax.numericCell(baseline[address]));
    const input = plain(cells) ? cells : {}, submitted = plain(formulas) ? formulas : {};
    const criteria = [], evaluated = {};
    for (const cell of outputCells) {
      const row = cell.slice(1), left = 'B' + row, right = 'C' + row;
      let parsed = null;
      const formula = Object.hasOwn(submitted, cell) ? submitted[cell] : '';
      try { parsed = parseDecisionFormula(rubric.runtime, formula); } catch {}
      const conditionMatches = parsed && (
        (parsed.left === left && parsed.operator === '>=' && parsed.right === right) ||
        (parsed.left === right && parsed.operator === '<=' && parsed.right === left));
      criteria.push({ id: 'decision-condition:' + cell, label: cell + ' checks the required minimum (including equality)',
        passed: Boolean(conditionMatches) });
      let actual = null;
      try { actual = evaluateDecisionFormula(rubric.runtime, formula, input); } catch (error) {
        evaluated[cell] = { result: null, error: error.message };
      }
      if (actual) evaluated[cell] = { ...actual, error: null };
      // Check both branches, even if only one is selected by the current values.
      // A wrong condition can still earn result credit if both literal branches
      // are correct and the actual result matches the goal on current inputs.
      let expected = null;
      try { expected = evaluateDecisionFormula(rubric.runtime, '=IF(' + left + '>=' + right + ',"Ready","Review")', input); } catch {}
      criteria.push({ id: 'decision-result:' + cell, label: cell + ' returns the required Ready/Review result',
        passed: Boolean(parsed && actual && expected &&
          parsed.whenTrue === 'Ready' && parsed.whenFalse === 'Review' && actual.result === expected.result) });
    }
    if (exercise.mode === 'independent')
      criteria.push({ id: 'original-inputs', label: 'Original exercise inputs preserved',
        passed: inputCells.every(address => Object.hasOwn(input, address) && numberMatches(input[address], baseline[address])) });
    return { ...result(criteria), evaluated };
  }

  // F4B: one numeric cell-value rule. Raw cell values and applied styling
  // are separate; matching addresses are always derived, never accepted as input.
  const conditionalCells = ['B2','B3','B4'];
  const conditionalRanges = freeze({
    'B2:B4': conditionalCells, 'B2:B3': ['B2','B3'], 'B3:B4': ['B3','B4'],
    B2: ['B2'], B3: ['B3'], B4: ['B4'],
  });
  const conditionalOperators = ['lt','lte','gt','gte','eq'];
  const conditionalStyles = ['red','green','amber'];
  function conditionalRuntime(ref) {
    const runtime = resolveRuntime(ref);
    if (runtime.engine !== 'bounded-conditional.v1')
      throw Error('A conditional-formatting practice runtime is required.');
    return runtime;
  }
  function validateConditionalRule(runtimeRef, rule) {
    conditionalRuntime(runtimeRef);
    if (!plain(rule) || Object.keys(rule).sort().join() !== 'operator,range,style,threshold' ||
        typeof rule.range !== 'string' || !Object.hasOwn(conditionalRanges, rule.range) ||
        !conditionalOperators.includes(rule.operator) || !conditionalStyles.includes(rule.style))
      throw Error('Choose a supported range, comparison and format.');
    const threshold = syntax.numericCell(rule.threshold);
    return { range: rule.range, operator: rule.operator, threshold: String(threshold), style: rule.style };
  }
  function conditionalView(runtimeRef, rule, cells) {
    conditionalRuntime(runtimeRef);
    if (!plain(cells)) throw Error('Worksheet inputs are required.');
    const active = rule === null ? null : validateConditionalRule(runtimeRef, rule);
    const threshold = active ? syntax.numericCell(active.threshold) : null;
    const compare = (a,b,op) => ({ lt:a<b, lte:a<=b, gt:a>b, gte:a>=b, eq:a===b })[op];
    const invalid = [], highlighted = [];
    for (const address of conditionalCells) {
      let value;
      try {
        if (!Object.hasOwn(cells,address)) throw Error('Missing input');
        value = syntax.numericCell(cells[address]);
      } catch { invalid.push(address); continue; }
      if (active && conditionalRanges[active.range].includes(address) &&
          compare(value,threshold,active.operator)) highlighted.push(address);
    }
    return { highlighted, invalid, style: active?.style ?? null };
  }
  function gradeConditional(rubricRef, exercise, rule, cells) {
    const rubric = resolveRubric(rubricRef);
    if (rubric.engine !== 'conditional-foundations.v1')
      throw Error('A conditional-formatting rubric is required.');
    const lesson = resolveLesson({ id: exercise?.lesson?.id, version: exercise?.lesson?.version });
    const runtime = conditionalRuntime(rubric.runtime);
    if (lesson.rubric.id !== rubric.id || lesson.rubric.version !== rubric.version ||
        !runtime.lessons.some(ref => ref.id === lesson.id && ref.version === lesson.version) ||
        !runtime.capabilities.includes(lesson.capability_id) ||
        !['guided','independent'].includes(exercise.mode))
      throw Error('Conditional lesson and rubric do not match.');
    const { inputCells, goal } = lesson.worksheet;
    const baseline = exercise.values;
    if (!plain(baseline) || Object.keys(baseline).sort().join() !== inputCells.slice().sort().join())
      throw Error('Conditional exercise inputs do not match the lesson.');
    inputCells.forEach(address => syntax.numericCell(baseline[address]));
    const target = validateConditionalRule(rubric.runtime, { ...goal, threshold: exercise.threshold });
    const active = rule === null ? null : validateConditionalRule(rubric.runtime, rule);
    const view = conditionalView(rubric.runtime, active, cells);
    const expected = conditionalView(rubric.runtime, target, cells);
    const criteria = [
      { id:'rule-range', label:'Rule applies to the entire B2:B4 range', passed:active?.range === target.range },
      { id:'rule-operator', label:'Rule uses strictly less than', passed:active?.operator === target.operator },
      { id:'rule-threshold', label:'Rule uses the requested numeric threshold', passed:active?.threshold === target.threshold },
      { id:'rule-style', label:'Rule uses light red fill and dark red text', passed:active?.style === target.style },
      { id:'matched-cells', label:'Actual highlighted cells match the goal, with all inputs valid',
        passed:active !== null && view.invalid.length === 0 &&
          view.highlighted.join(',') === expected.highlighted.join(',') },
    ];
    if (exercise.mode === 'independent') criteria.push({ id:'original-inputs',
      label:'Original exercise inputs preserved',
      passed:inputCells.every(address => Object.hasOwn(cells,address) && numberMatches(cells[address],baseline[address])) });
    return { ...result(criteria), view };
  }

  // F4C: exact, case-insensitive text-code lookups over a three-row catalog.
  // No arbitrary expressions, wildcards, approximate matches or formula chains.
  const lookupGap='(?: |\\r\\n)*';
  const lookupRef='\\$?[AE]\\$?[234]';
  const lookupCell='\\$?[ABC]\\$?[234]';
  const lookupRange='('+lookupCell+':'+lookupCell+')';
  const lookupPrefix='^'+lookupGap+'='+lookupGap;
  const lookupEnd=lookupGap+'\\)'+lookupGap+'$';
  const lookupComma=lookupGap+','+lookupGap;
  const lookupX=new RegExp(lookupPrefix+'XLOOKUP\\('+lookupGap+'('+lookupRef+')'+lookupComma+
    lookupRange+lookupComma+lookupRange+'(?:'+lookupComma+','+lookupGap+'0)?'+lookupEnd,'i');
  const lookupV=new RegExp(lookupPrefix+'VLOOKUP\\('+lookupGap+'('+lookupRef+')'+lookupComma+
    lookupRange+lookupComma+'([123])'+lookupComma+'(?:FALSE|0)'+lookupEnd,'i');
  const lookupInputs=['A2','B2','C2','A3','B3','C3','A4','B4','C4','E2'];
  function lookupRuntime(ref){
    const runtime=resolveRuntime(ref);
    if(runtime.engine!=='bounded-lookup.v1')throw Error('A lookup practice runtime is required.');
    return runtime;
  }
  const lookupAddress=s=>s.replaceAll('$','').toUpperCase();
  function lookupRectangle(range){
    const [first,last]=range.split(':').map(lookupAddress);
    const left=first.charCodeAt(0),right=last.charCodeAt(0),start=Number(first[1]),end=Number(last[1]);
    if(left>right||start>end)throw Error('Use an ordered catalog range.');
    return {left,right,start,end};
  }
  const lookupColumn=(col,start,end)=>String.fromCharCode(col)+start+':'+String.fromCharCode(col)+end;
  function parseLookupFormula(runtimeRef,formula){
    lookupRuntime(runtimeRef);
    if(typeof formula!=='string'||formula.length>160)throw Error('Enter a supported lookup formula, up to 160 characters.');
    const x=lookupX.exec(formula),v=lookupV.exec(formula);
    const match=x||v;
    if(!match||match[0].length!==formula.length)
      throw Error('Use XLOOKUP with exact matching or VLOOKUP with FALSE/0. Keep references and tokens together.');
    const key=lookupAddress(match[1]);
    if(!['E2','A2','A3','A4'].includes(key))throw Error('Use a supported code cell.');
    const search=lookupRectangle(match[2]);
    let returns,fn;
    if(x){
      returns=lookupRectangle(match[3]);fn='XLOOKUP';
      if(search.left!==65||search.right!==65||returns.left!==returns.right||
          search.end-search.start!==returns.end-returns.start)
        throw Error('Choose an A-column search range and an equally long one-column return range.');
    }else{
      fn='VLOOKUP';
      const index=Number(match[3]),col=search.left+index-1;
      if(search.left!==65||col>search.right)throw Error('The table must start in column A and contain the requested column.');
      returns={left:col,right:col,start:search.start,end:search.end};
    }
    return {fn,key,search:lookupColumn(65,search.start,search.end),
      returns:lookupColumn(returns.left,returns.start,returns.end)};
  }
  function lookupCode(value){
    if(typeof value!=='string'||! /^[A-Za-z][A-Za-z0-9_-]{0,23}$/.test(value)||
        /[\r\n]/.test(value))throw Error('Use a code of 1–24 ASCII characters, starting with a letter; letters, digits, hyphens and underscores only.');
    return value.toUpperCase();
  }
  function lookupLabel(value){
    if(typeof value!=='string'||!value.trim()||value.length>80||/[\x00-\x1f\x7f]/.test(value))
      throw Error('Use a nonempty item label of at most 80 characters.');
    return value;
  }
  function lookupValue(cells,address){
    if(!Object.hasOwn(cells,address))throw Error('Missing input '+address+'.');
    const value=cells[address];
    return address[0]==='C'?syntax.numericCell(value):address[0]==='B'?lookupLabel(value):lookupCode(value);
  }
  function evaluateLookupFormula(runtimeRef,formula,cells){
    const parsed=parseLookupFormula(runtimeRef,formula);
    if(!plain(cells))throw Error('Worksheet inputs are required.');
    const key=lookupValue(cells,parsed.key),s=lookupRectangle(parsed.search),r=lookupRectangle(parsed.returns);
    // Validate the entire searched range before returning any match.
    const keys=[];
    for(let row=s.start;row<=s.end;row++)keys.push(lookupValue(cells,'A'+row));
    const index=keys.indexOf(key);
    if(index===-1)return {result:null,error:'#N/A',matchedCell:null};
    const address=String.fromCharCode(r.left)+(r.start+index);
    // Return the original spelling for a text code, not the comparison key.
    let resultValue=lookupValue(cells,address);
    if(address[0]==='A')resultValue=cells[address];
    return {result:resultValue,error:null,matchedCell:address};
  }
  function gradeLookup(rubricRef,exercise,formula,cells){
    const rubric=resolveRubric(rubricRef);
    if(rubric.engine!=='lookup-foundations.v1')throw Error('A lookup rubric is required.');
    const lesson=resolveLesson({id:exercise?.lesson?.id,version:exercise?.lesson?.version});
    const runtime=lookupRuntime(rubric.runtime);
    if(lesson.rubric.id!==rubric.id||lesson.rubric.version!==rubric.version||
        !runtime.lessons.some(ref=>ref.id===lesson.id&&ref.version===lesson.version)||
        !runtime.capabilities.includes(lesson.capability_id)||
        !['guided','independent'].includes(exercise.mode))
      throw Error('Lookup lesson and rubric do not match.');
    const baseline=exercise.values;
    if(!plain(baseline)||Object.keys(baseline).sort().join()!==lookupInputs.slice().sort().join())
      throw Error('Lookup exercise inputs do not match the lesson.');
    lookupInputs.forEach(address=>lookupValue(baseline,address));
    let parsed=null,evaluated={result:null,error:'Enter a supported lookup formula.',matchedCell:null},expected=null;
    try{parsed=parseLookupFormula(rubric.runtime,formula);}catch{}
    try{evaluated=evaluateLookupFormula(rubric.runtime,formula,cells);}
    catch(error){evaluated={result:null,error:error.message,matchedCell:null};}
    try{expected=evaluateLookupFormula(rubric.runtime,lesson.worksheet.formula,cells);}catch{}
    const criteria=[
      {id:'lookup-function',label:'Use the requested '+lesson.fn+' function',passed:parsed?.fn===lesson.fn},
      {id:'lookup-key',label:'Look up the code in E2',passed:parsed?.key===lesson.worksheet.query},
      {id:'search-range',label:'Search the complete code range A2:A4',passed:parsed?.search===lesson.worksheet.search},
      {id:'return-range',label:'Return the corresponding amount from C2:C4',passed:parsed?.returns===lesson.worksheet.returns},
      {id:'lookup-result',label:'Retrieve the correct numeric amount for the current code',
        passed:expected?.error===null&&evaluated.error===null&&typeof evaluated.result==='number'&&evaluated.result===expected.result},
    ];
    if(exercise.mode==='independent')criteria.push({id:'original-inputs',label:'Original catalog and lookup code preserved',
      passed:plain(cells)&&lookupInputs.every(address=>Object.hasOwn(cells,address)&&
        (address[0]==='C'?numberMatches(cells[address],baseline[address]):cells[address]===baseline[address]))});
    return {...result(criteria),evaluated};
  }

  // F5A: exact text criteria and aligned ranges, not a general Excel interpreter.
  const summaryGap='(?: |\\r\\n)*';
  const summaryOuter=new RegExp('^'+summaryGap+'='+summaryGap+'(SUMIF|SUMIFS|COUNTIF)\\('+summaryGap+'([^()]*)\\)'+summaryGap+'$','i');
  const summaryRangePattern=new RegExp('^'+summaryGap+'(\\$?[BCD]\\$?[2-7])'+summaryGap+':'+summaryGap+'(\\$?[BCD]\\$?[2-7])'+summaryGap+'$','i');
  const summaryCriterionPattern=new RegExp('^'+summaryGap+'(?:(\\$?F\\$?[23])|"([A-Za-z][A-Za-z0-9 _-]{0,31})")'+summaryGap+'$','i');
  const summaryInputCells=[2,3,4,5,6,7].flatMap(row=>['A'+row,'B'+row,'C'+row,'D'+row]).concat(['F2','F3']);
  function summaryRuntime(ref){
    const runtime=resolveRuntime(ref);
    if(runtime.engine!=='bounded-conditional-summary.v1')throw Error('A conditional-summary runtime is required.');
    return runtime;
  }
  const summaryAddress=value=>value.replaceAll('$','').toUpperCase();
  function summaryRange(value,columns){
    const match=summaryRangePattern.exec(value);
    if(!match||match[0].length!==value.length)throw Error('Use a contiguous range within B2:D7.');
    const first=summaryAddress(match[1]),last=summaryAddress(match[2]);
    if(first[0]!==last[0]||!columns.includes(first[0])||Number(first[1])>Number(last[1]))
      throw Error('Use an ordered single-column range in the supported columns.');
    return first+':'+last;
  }
  function summaryCriterion(value){
    const match=summaryCriterionPattern.exec(value);
    if(!match||match[0].length!==value.length)throw Error('Use F2/F3 or an exact quoted text criterion.');
    return match[1]?{kind:'cell',value:summaryAddress(match[1])}:{kind:'text',value:match[2]};
  }
  const summaryAddresses=range=>{
    const [first,last]=range.split(':');
    return Array.from({length:Number(last[1])-Number(first[1])+1},(_,i)=>first[0]+(Number(first[1])+i));
  };
  function parseSummaryFormula(runtimeRef,formula){
    summaryRuntime(runtimeRef);
    if(typeof formula!=='string'||formula.length>200)throw Error('Enter a supported summary formula of at most 200 characters.');
    const match=summaryOuter.exec(formula);
    if(!match||match[0].length!==formula.length)throw Error('Use SUMIF, SUMIFS or COUNTIF with contiguous function and cell tokens.');
    const fn=match[1].toUpperCase(),args=match[2].split(',');
    if(args.length!==({SUMIF:3,SUMIFS:5,COUNTIF:2})[fn])throw Error('Check the number and order of formula arguments.');
    const pair=(range,criterion)=>({range:summaryRange(range,['B','C']),criterion:summaryCriterion(criterion)});
    let pairs,sumRange=null;
    if(fn==='SUMIFS'){
      sumRange=summaryRange(args[0],['D']);pairs=[pair(args[1],args[2]),pair(args[3],args[4])];
    }else{
      pairs=[pair(args[0],args[1])];
      if(fn==='SUMIF')sumRange=summaryRange(args[2],['D']);
    }
    const ranges=[...pairs.map(p=>p.range),...(sumRange?[sumRange]:[])],length=summaryAddresses(ranges[0]).length;
    if(ranges.some(r=>summaryAddresses(r).length!==length))throw Error('Every range must have the same number of rows in this practice.');
    return {fn,pairs,sumRange};
  }
  function summaryText(value){
    if(typeof value!=='string'||! /^[A-Za-z][A-Za-z0-9 _-]{0,31}$/.test(value)||/[\r\n]/.test(value))
      throw Error('Use nonempty exact text of 1–32 supported ASCII characters; no wildcards or comparison operators.');
    return value.toUpperCase();
  }
  function summaryLabel(value){
    if(typeof value!=='string'||!value.trim()||value.length>80||/[\x00-\x1f\x7f]/.test(value))
      throw Error('Use a nonempty record label of at most 80 characters.');
    return value;
  }
  function summaryValue(cells,address){
    if(!Object.hasOwn(cells,address))throw Error('Missing input '+address+'.');
    const value=cells[address];
    return address[0]==='D'?syntax.numericCell(value):address[0]==='A'?summaryLabel(value):summaryText(value);
  }
  function evaluateSummaryFormula(runtimeRef,formula,cells){
    const parsed=parseSummaryFormula(runtimeRef,formula);
    if(!plain(cells))throw Error('Worksheet inputs are required.');
    const pairs=parsed.pairs.map(p=>({addresses:summaryAddresses(p.range),
      expected:p.criterion.kind==='cell'?summaryValue(cells,p.criterion.value):summaryText(p.criterion.value)}));
    const compared=pairs.map(p=>p.addresses.map(address=>summaryValue(cells,address)===p.expected));
    const amountAddresses=parsed.sumRange?summaryAddresses(parsed.sumRange):null;
    const amounts=amountAddresses?amountAddresses.map(address=>summaryValue(cells,address)):null;
    let total=0;
    const matched=[];
    for(let i=0;i<compared[0].length;i++){
      if(!compared.every(values=>values[i]))continue;
      // Preserve positional pairing even when a learner shifts a range.
      matched.push({criteria:pairs.map(p=>p.addresses[i]),amount:amountAddresses?amountAddresses[i]:null});
      total+=amounts?amounts[i]:1;
    }
    return {result:Number(total.toPrecision(15)),error:null,matched};
  }
  function gradeSummary(rubricRef,exercise,formula,cells){
    const rubric=resolveRubric(rubricRef);
    if(rubric.engine!=='conditional-summary-foundations.v1')throw Error('A conditional-summary rubric is required.');
    const lesson=resolveLesson({id:exercise?.lesson?.id,version:exercise?.lesson?.version});
    const runtime=summaryRuntime(rubric.runtime);
    if(lesson.rubric.id!==rubric.id||lesson.rubric.version!==rubric.version||
        !runtime.lessons.some(ref=>ref.id===lesson.id&&ref.version===lesson.version)||
        !runtime.capabilities.includes(lesson.capability_id)||
        !['guided','independent'].includes(exercise.mode))
      throw Error('Summary lesson and rubric do not match.');
    const baseline=exercise.values;
    if(!plain(baseline)||Object.keys(baseline).sort().join()!==summaryInputCells.slice().sort().join())
      throw Error('Summary exercise inputs do not match the lesson.');
    summaryInputCells.forEach(address=>summaryValue(baseline,address));
    const goal=lesson.worksheet;
    let parsed=null,evaluated={result:null,error:'Enter a supported summary formula.',matched:[]},expected=null;
    try{parsed=parseSummaryFormula(rubric.runtime,formula);}catch{}
    try{evaluated=evaluateSummaryFormula(rubric.runtime,formula,cells);}
    catch(error){evaluated={result:null,error:error.message,matched:[]};}
    try{expected=evaluateSummaryFormula(rubric.runtime,goal.formula,cells);}catch{}
    const actualPairs=parsed?.pairs??[];
    const columnsMatch=actualPairs.length===goal.pairs.length&&goal.pairs.every(p=>actualPairs.some(a=>a.range===p.range));
    const referencesMatch=actualPairs.length===goal.pairs.length&&goal.pairs.every(p=>
      actualPairs.some(a=>a.range[0]===p.range[0]&&a.criterion.kind==='cell'&&a.criterion.value===p.criterion));
    const criteria=[
      {id:'summary-function',label:'Use the requested '+lesson.fn+' function',passed:parsed?.fn===lesson.fn},
      {id:'criteria-ranges',label:'Use the complete required criteria ranges',passed:columnsMatch},
      {id:'criteria-references',label:'Use the requested criterion cells with the corresponding columns',passed:referencesMatch},
    ];
    if(goal.sumRange)criteria.push({id:'sum-range',label:'Sum the complete aligned amount range D2:D7',passed:parsed?.sumRange===goal.sumRange});
    criteria.push({id:'summary-result',label:'Calculate the correct numeric summary for current inputs',
      passed:expected?.error===null&&evaluated.error===null&&evaluated.result===expected.result});
    if(exercise.mode==='independent')criteria.push({id:'original-inputs',label:'Original records and criteria preserved',
      passed:plain(cells)&&summaryInputCells.every(address=>Object.hasOwn(cells,address)&&
        (address[0]==='D'?numberMatches(cells[address],baseline[address]):cells[address]===baseline[address]))});
    return {...result(criteria),evaluated};
  }

  // F5B bounded PivotTable: separate source, cached snapshot and field layout.
  const pivotInputCells=[2,3,4,5,6,7].flatMap(row=>['A'+row,'B'+row,'C'+row,'D'+row]);
  const pivotStatuses=['Ready','Pending','Completed'];
  function pivotRuntime(ref){
    const runtime=resolveRuntime(ref);
    if(runtime.engine!=='bounded-pivot.v1')throw Error('A PivotTable practice runtime is required.');
    return runtime;
  }
  function validatePivotLayout(runtimeRef,layout){
    pivotRuntime(runtimeRef);
    if(!plain(layout)||Object.keys(layout).sort().join()!=='columns,filter,rows,values'||
        !['group','status'].includes(layout.rows)||!['none','group','status'].includes(layout.columns)||
        layout.rows===layout.columns||!['sum-amount','count-records'].includes(layout.values)||
        !['all',...pivotStatuses].includes(layout.filter))
      throw Error('Choose distinct row/column fields, a supported Values setting and status filter.');
    if(layout.filter!=='all'&&(layout.rows==='status'||layout.columns==='status'))
      throw Error('Use Status in only one area; move it out of Rows/Columns before using a Status filter.');
    return {rows:layout.rows,columns:layout.columns,values:layout.values,filter:layout.filter};
  }
  function capturePivotSource(runtimeRef,cells){
    pivotRuntime(runtimeRef);
    if(!plain(cells)||Object.keys(cells).sort().join()!==pivotInputCells.slice().sort().join())
      throw Error('Provide all six complete source records.');
    const snapshot={};
    for(const address of pivotInputCells){
      const value=cells[address];
      if(address[0]==='A')snapshot[address]=summaryLabel(value);
      else if(address[0]==='B'){
        if(!pivotStatuses.includes(value))throw Error('Use a preset status in '+address+'.');
        snapshot[address]=value;
      }else if(address[0]==='C'){
        summaryText(value);snapshot[address]=value;
      }else snapshot[address]=String(syntax.numericCell(value));
    }
    return snapshot;
  }
  function pivotView(runtimeRef,layout,cells){
    const config=validatePivotLayout(runtimeRef,layout),snapshot=capturePivotSource(runtimeRef,cells);
    const records=[2,3,4,5,6,7].map(row=>({id:row,record:snapshot['A'+row],
      status:snapshot['B'+row],group:snapshot['C'+row],amount:Number(snapshot['D'+row])}));
    const included=records.filter(r=>config.filter==='all'||r.status===config.filter);
    // Group case variants together; preserve the first displayed spelling.
    const fieldKey=(record,field)=>record[field].toUpperCase();
    function categories(field){
      const map=new Map();
      for(const r of included)if(!map.has(fieldKey(r,field)))map.set(fieldKey(r,field),r[field]);
      return [...map.keys()].sort().map(key=>({key,label:map.get(key)}));
    }
    const rowCategories=categories(config.rows),columnCategories=config.columns==='none'?
      [{key:'all',label:config.values==='sum-amount'?'Sum of Amount':'Count of Record'}]:categories(config.columns);
    const aggregate=rows=>Number((config.values==='sum-amount'?rows.reduce((sum,r)=>sum+r.amount,0):rows.length).toPrecision(15));
    const rows=rowCategories.map(category=>{
      const selected=included.filter(r=>fieldKey(r,config.rows)===category.key);
      return {label:category.label,cells:columnCategories.map(col=>{
        const matches=config.columns==='none'?selected:selected.filter(r=>fieldKey(r,config.columns)===col.key);
        return matches.length?aggregate(matches):null;
      }),total:aggregate(selected)};
    });
    return {columns:columnCategories.map(c=>c.label),rows,
      columnTotals:columnCategories.map(col=>aggregate(config.columns==='none'?included:included.filter(r=>fieldKey(r,config.columns)===col.key))),
      grandTotal:aggregate(included),includedRows:included.map(r=>r.id)};
  }
  function gradePivot(rubricRef,exercise,layout,snapshot,current){
    const rubric=resolveRubric(rubricRef);
    if(rubric.engine!=='pivot-foundations.v1')throw Error('A PivotTable rubric is required.');
    const lesson=resolveLesson({id:exercise?.lesson?.id,version:exercise?.lesson?.version});
    const runtime=pivotRuntime(rubric.runtime);
    if(lesson.rubric.id!==rubric.id||lesson.rubric.version!==rubric.version||
        !runtime.lessons.some(ref=>ref.id===lesson.id&&ref.version===lesson.version)||
        !runtime.capabilities.includes(lesson.capability_id)||
        !['guided','independent'].includes(exercise.mode))
      throw Error('PivotTable lesson and rubric do not match.');
    const baseline=capturePivotSource(rubric.runtime,exercise.values),goal=lesson.goal;
    const config=layout===null?null:validatePivotLayout(rubric.runtime,layout);
    const saved=config?capturePivotSource(rubric.runtime,snapshot):null;
    const view=config?pivotView(rubric.runtime,config,saved):null;
    let fresh=null,expected=null;
    try{fresh=capturePivotSource(rubric.runtime,current);expected=pivotView(rubric.runtime,goal,fresh);}catch{}
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    // Compare display values and totals, not just a coincidentally equal grand total.
    const display=v=>v&&({columns:v.columns,rows:v.rows,columnTotals:v.columnTotals,grandTotal:v.grandTotal});
    const criteria=[
      {id:'row-field',label:'Use the requested Rows field',passed:config?.rows===goal.rows},
      {id:'column-field',label:'Use the requested Columns field (or none)',passed:config?.columns===goal.columns},
      {id:'value-field',label:'Use the requested Values field and aggregation',passed:config?.values===goal.values},
      {id:'report-filter',label:'Use the requested Status report filter',passed:config?.filter===goal.filter},
      {id:'pivot-output',label:'Complete summary cells and totals match the goal on current source data',
        passed:view!==null&&expected!==null&&same(display(view),display(expected))},
      {id:'fresh-source',label:'PivotTable uses a current, valid source snapshot',passed:saved!==null&&fresh!==null&&same(saved,fresh)},
    ];
    if(exercise.mode==='independent')criteria.push({id:'original-records',label:'All original source records preserved',
      passed:fresh!==null&&same(fresh,baseline)});
    return {...result(criteria),view};
  }

  // F5C uses the exact v1 PivotTable source and row-only aggregation contract.
  const chartPivotRef={id:'personal-pivots',version:1};
  function chartRuntime(ref){
    const runtime=resolveRuntime(ref);
    if(runtime.engine!=='bounded-business-chart.v1')throw Error('A chart practice runtime is required.');
    return runtime;
  }
  function validateChartConfig(ref,config){
    chartRuntime(ref);
    if(!plain(config)||Object.keys(config).sort().join()!=='category,filter,measure,type'||
        !['column','bar'].includes(config.type))throw Error('Choose a column or horizontal bar chart and its summary fields.');
    validatePivotLayout(chartPivotRef,{rows:config.category,columns:'none',values:config.measure,filter:config.filter});
    return {type:config.type,category:config.category,measure:config.measure,filter:config.filter};
  }
  function captureChartSource(ref,cells){
    chartRuntime(ref);
    return capturePivotSource(chartPivotRef,cells);
  }
  function chartView(ref,config,cells){
    const c=validateChartConfig(ref,config);
    const pivot=pivotView(chartPivotRef,{rows:c.category,columns:'none',values:c.measure,filter:c.filter},cells);
    const rows=pivot.rows.map(row=>({label:row.label,value:row.total}));
    const values=rows.map(row=>row.value);
    if(![...values,pivot.grandTotal].every(Number.isFinite))throw Error('The summary exceeds the supported numeric range.');
    const min=Math.min(0,...values),max=Math.max(0,...values);
    // Scale through a common magnitude before subtracting: mixed signs can overflow max-min.
    const scale=Math.max(Math.abs(min),Math.abs(max))||1;
    const lo=min/scale,hi=max/scale,span=hi-lo||1;
    const position=value=>(value/scale-lo)/span;
    const top=rows.length?Math.max(...values):null;
    const leaders=rows.filter(row=>row.value===top);
    const insight=!rows.length?'none':leaders.length>1?'tie':'row:'+rows.indexOf(leaders[0]);
    return {rows,total:pivot.grandTotal,includedRows:pivot.includedRows,
      axis:{min,max,zero:position(0),positions:values.map(position)},insight};
  }
  function gradeChart(rubricRef,exercise,config,snapshot,current,insight){
    const rubric=resolveRubric(rubricRef);
    if(rubric.engine!=='chart-foundations.v1')throw Error('A chart rubric is required.');
    const lesson=resolveLesson({id:exercise?.lesson?.id,version:exercise?.lesson?.version});
    const runtime=chartRuntime(rubric.runtime);
    if(lesson.rubric.id!==rubric.id||lesson.rubric.version!==rubric.version||
        !runtime.lessons.some(r=>r.id===lesson.id&&r.version===lesson.version)||
        !runtime.capabilities.includes(lesson.capability_id)||!['guided','independent'].includes(exercise.mode))
      throw Error('Chart lesson and rubric do not match.');
    const baseline=captureChartSource(rubric.runtime,exercise.values),goal=lesson.goal;
    const c=config===null?null:validateChartConfig(rubric.runtime,config);
    const saved=c?captureChartSource(rubric.runtime,snapshot):null;
    const view=c?chartView(rubric.runtime,c,saved):null;
    let fresh=null,expected=null;
    try{fresh=captureChartSource(rubric.runtime,current);expected=chartView(rubric.runtime,goal,fresh);}catch{}
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const data=v=>v&&({rows:v.rows,total:v.total,includedRows:v.includedRows});
    const correctData=!!view&&!!expected&&same(data(view),data(expected));
    const isFresh=!!saved&&!!fresh&&!!expected&&same(saved,fresh);
    const criteria=[
      {id:'chart-type',label:'Use the requested chart type',passed:c?.type===goal.type},
      {id:'category-field',label:'Use the requested category field',passed:c?.category===goal.category},
      {id:'measure',label:'Use the requested measure',passed:c?.measure===goal.measure},
      {id:'report-filter',label:'Use the requested report scope',passed:c?.filter===goal.filter},
      {id:'chart-data',label:'Chart categories, values, total and included records match current source and task',passed:correctData},
      {id:'fresh-source',label:'Report uses a current valid source snapshot',passed:isFresh},
      {id:'report-insight',label:'Identify the highest category, tie or no data in the requested report',passed:correctData&&isFresh&&insight===expected.insight}
    ];
    if(exercise.mode==='independent')criteria.push({id:'original-records',label:'All original source records preserved',passed:!!fresh&&same(fresh,baseline)});
    return {...result(criteria),view};
  }

  // F6A parses bounded delimited text without cleaning, coercion or evaluation.
  function importRuntime(ref){
    const runtime=resolveRuntime(ref);
    if(runtime.engine!=='bounded-delimited-import.v1')throw Error('A delimited-data import runtime is required.');
    return runtime;
  }
  function importSettings(runtime,settings){
    if(!plain(settings)||Object.keys(settings).sort().join()!=='delimiter,headers'||
        Object.getOwnPropertySymbols(settings).length||!runtime.delimiters.includes(settings.delimiter)||
        typeof settings.headers!=='boolean')
      throw Error('Choose comma, semicolon or tab as the delimiter, and a true or false headers setting.');
    return {delimiter:settings.delimiter,headers:settings.headers};
  }
  function previewDelimitedData(ref,text,settings){
    const runtime=importRuntime(ref),options=importSettings(runtime,settings),limits=runtime.limits;
    if(typeof text!=='string')throw Error('The import source must be text.');
    // UTF-16 length is a safe early lower bound; count actual UTF-8 bytes next.
    if(text.length>limits.bytes)throw Error('The source exceeds the 64 KiB (65536-byte) UTF-8 limit.');
    const byteLength=new TextEncoder().encode(text).length;
    if(byteLength>limits.bytes)throw Error('The source exceeds the 64 KiB (65536-byte) UTF-8 limit.');
    const chars=Array.from(text.charCodeAt(0)===0xFEFF?text.slice(1):text);
    if(!chars.length)throw Error('Enter delimited text before creating a preview.');
    const records=[];
    let row=[],field='',characters=0,state='start',pending=false;
    const rowNumber=()=>records.length+1;
    function append(char){
      characters+=1;
      if(characters>limits.cell_characters)
        throw Error('Row '+rowNumber()+', column '+(row.length+1)+' exceeds the 1000-character cell limit.');
      field+=char;
    }
    function finishField(){
      if(row.length>=limits.columns)throw Error('Row '+rowNumber()+' exceeds the 20-column limit.');
      row.push(field);field='';characters=0;state='start';
    }
    function finishRow(){
      if(records.length>=limits.rows+(options.headers?1:0))
        throw Error('Row '+rowNumber()+' exceeds the 100-data-row limit.');
      if(records.length&&row.length!==records[0].length)
        throw Error('Row '+rowNumber()+' has '+row.length+' columns; expected '+records[0].length+'. Choose the correct delimiter or fix the source.');
      records.push(row);row=[];pending=false;
    }
    for(let i=0;i<chars.length;i+=1){
      const char=chars[i],code=char.codePointAt(0);
      if((code<=0x1F&&!['\t','\r','\n'].includes(char))||(code>=0x7F&&code<=0x9F))
        throw Error('Row '+rowNumber()+' contains an unsupported control character (U+'+code.toString(16).toUpperCase().padStart(4,'0')+').');
      if(code>=0xD800&&code<=0xDFFF)
        throw Error('Row '+rowNumber()+' contains invalid Unicode text. Use valid UTF-8 text.');
      if(state==='quoted'){
        if(char==='"')state='after-quote';else append(char);
        pending=true;
      }else if(state==='after-quote'&&char==='"'){
        append('"');state='quoted';pending=true;
      }else if(char===options.delimiter){
        finishField();pending=true;
      }else if(char==='\r'||char==='\n'){
        finishField();finishRow();
        if(char==='\r'&&chars[i+1]==='\n')i+=1;
      }else if(state==='after-quote'){
        throw Error('Row '+rowNumber()+', column '+(row.length+1)+': a closing quote must be followed by the delimiter or a line ending.');
      }else if(char==='"'){
        if(state!=='start')throw Error('Row '+rowNumber()+', column '+(row.length+1)+': a quote must begin the field; use doubled quotes inside a quoted field.');
        state='quoted';pending=true;
      }else{
        append(char);state='unquoted';pending=true;
      }
    }
    if(state==='quoted')throw Error('Row '+rowNumber()+', column '+(row.length+1)+' has an unclosed quoted field.');
    // A final record separator ends the last record; it does not add another.
    if(pending){finishField();finishRow();}
    const columnCount=records[0].length;
    let columns;
    if(options.headers){
      columns=records[0].slice();
      const names=new Set();
      columns.forEach((name,index)=>{
        if(!name.trim())throw Error('Header column '+(index+1)+' is empty. Supply a header or turn off first-row headers.');
        if(names.has(name))throw Error('Header column '+(index+1)+' duplicates an earlier header. Use unique exact header names or turn off first-row headers.');
        names.add(name);
      });
    }else columns=Array.from({length:columnCount},(_,index)=>'Column'+(index+1));
    const rows=records.slice(options.headers?1:0).map(record=>record.slice());
    return {source:text,settings:options,columns,rows,rowCount:rows.length,columnCount,byteLength};
  }
  function importPreviewMatches(snapshot,current){
    if(!plain(snapshot)||Object.keys(snapshot).sort().join()!=='byteLength,columnCount,columns,rowCount,rows,settings,source'||
        Object.getOwnPropertySymbols(snapshot).length)return false;
    const dense=(value,length)=>Array.isArray(value)&&value.length===length&&
      Object.keys(value).length===length&&!Object.getOwnPropertySymbols(value).length&&
      Array.from({length},(_,index)=>Object.hasOwn(value,index)).every(Boolean);
    if(!plain(snapshot.settings)||Object.keys(snapshot.settings).sort().join()!=='delimiter,headers'||
        Object.getOwnPropertySymbols(snapshot.settings).length||
        snapshot.source!==current.source||snapshot.settings.delimiter!==current.settings.delimiter||
        snapshot.settings.headers!==current.settings.headers||snapshot.rowCount!==current.rowCount||
        snapshot.columnCount!==current.columnCount||snapshot.byteLength!==current.byteLength||
        !dense(snapshot.columns,current.columnCount)||!dense(snapshot.rows,current.rowCount))return false;
    return snapshot.columns.every((value,index)=>value===current.columns[index])&&
      snapshot.rows.every((row,index)=>dense(row,current.columnCount)&&row.every((value,column)=>value===current.rows[index][column]));
  }
  function gradeImport(rubricRef,exercise,snapshot,currentText,settings){
    const rubric=resolveRubric(rubricRef);
    if(rubric.engine!=='data-import-foundations.v1')throw Error('A data-import rubric is required.');
    const lesson=resolveLesson({id:exercise?.lesson?.id,version:exercise?.lesson?.version});
    const runtime=importRuntime(rubric.runtime),goal=lesson.goal;
    if(lesson.rubric.id!==rubric.id||lesson.rubric.version!==rubric.version||
        !runtime.lessons.some(ref=>ref.id===lesson.id&&ref.version===lesson.version)||
        !runtime.capabilities.includes(lesson.capability_id)||!['guided','independent'].includes(exercise.mode))
      throw Error('Import lesson and rubric do not match.');
    const baseline=previewDelimitedData(rubric.runtime,exercise.source,{delimiter:exercise.delimiter,headers:goal.headers});
    if(baseline.rowCount!==goal.rows||baseline.columnCount!==goal.columns)
      throw Error('The sample source does not match the registered import lesson.');
    let options=null,current=null;
    try{options=importSettings(runtime,settings);current=previewDelimitedData(rubric.runtime,currentText,options);}catch{}
    const fresh=!!current&&importPreviewMatches(snapshot,current);
    const preserved=fresh&&current.rowCount===goal.rows&&current.columnCount===goal.columns&&
      JSON.stringify(current.columns)===JSON.stringify(baseline.columns)&&
      JSON.stringify(current.rows)===JSON.stringify(baseline.rows);
    return result([
      {id:'delimiter',label:'Choose the sample delimiter',passed:options?.delimiter===exercise.delimiter},
      {id:'headers',label:'Use the first row as headers',passed:options?.headers===goal.headers},
      {id:'fresh-preview',label:'Preview matches the current valid source and settings',passed:fresh},
      {id:'source-records',label:'All six original records and four column headers are preserved as text',passed:preserved},
    ]);
  }

  // F6B transforms a validated, text-preserving import without mutating it.
  // These reviewed operations are deliberately fixed; source text is never code.
  function transformRecord(value,keys){
    return plain(value)&&Reflect.ownKeys(value).length===keys.length&&
      keys.every(key=>{
        const descriptor=Object.getOwnPropertyDescriptor(value,key);
        return descriptor&&descriptor.enumerable&&Object.hasOwn(descriptor,'value');
      });
  }
  function transformArray(value,length){
    return Array.isArray(value)&&Object.getPrototypeOf(value)===Array.prototype&&value.length===length&&
      Reflect.ownKeys(value).length===length+1&&Array.from({length},(_,index)=>{
        const descriptor=Object.getOwnPropertyDescriptor(value,String(index));
        return descriptor&&descriptor.enumerable&&Object.hasOwn(descriptor,'value');
      }).every(Boolean);
  }
  function transformMatches(value,expected){
    if(expected===null||typeof expected!=='object')return Object.is(value,expected);
    if(Array.isArray(expected))return transformArray(value,expected.length)&&
      expected.every((item,index)=>transformMatches(value[index],item));
    const keys=Object.keys(expected);
    return transformRecord(value,keys)&&keys.every(key=>transformMatches(value[key],expected[key]));
  }
  function transformRuntime(ref){
    if(!transformRecord(ref,['id','version']))throw Error('An exact transformation runtime ID and version are required.');
    const runtime=resolveRuntime(ref);
    if(runtime.engine!=='bounded-data-transforms.v1')throw Error('A data-transformation runtime is required.');
    return runtime;
  }
  function transformSource(runtime,snapshot){
    if(!transformRecord(snapshot,['source','settings','columns','rows','rowCount','columnCount','byteLength'])||
        !transformRecord(snapshot.settings,['delimiter','headers'])||snapshot.settings.headers!==true)
      throw Error('Import the current source with its first row as headers before transforming it.');
    const source=previewDelimitedData(runtime.import_runtime,snapshot.source,snapshot.settings);
    if(!transformMatches(snapshot,source)||!importPreviewMatches(snapshot,source))
      throw Error('The imported source snapshot does not match its text and settings. Import the current source again.');
    return source;
  }
  function transformConfig(runtime,columns,config){
    const fail=()=>{throw Error('Choose valid, explicit trim, blank-row, type, filter and kept-column settings.');};
    if(!transformRecord(config,['trimColumns','removeBlankRows','types','filter','keepColumns'])||
        typeof config.removeBlankRows!=='boolean')fail();
    function columnList(value,minimum){
      if(!Array.isArray(value)||value.length<minimum||value.length>columns.length||
          !transformArray(value,value.length)||value.some(column=>!columns.includes(column))||
          new Set(value).size!==value.length)fail();
      return value.slice();
    }
    const trim=columnList(config.trimColumns,0),keepColumns=columnList(config.keepColumns,1);
    if(!transformArray(config.types,columns.length)||config.types.some(item=>
      !transformRecord(item,['column','type'])||!columns.includes(item.column)||!runtime.types.includes(item.type))||
      new Set(config.types.map(item=>item.column)).size!==columns.length)fail();
    const types=columns.map(column=>({column,type:config.types.find(item=>item.column===column).type}));
    let filter=null;
    if(config.filter!==null){
      if(!transformRecord(config.filter,['column','value'])||!columns.includes(config.filter.column)||
          types.find(item=>item.column===config.filter.column).type!=='text'||
          typeof config.filter.value!=='string'||Array.from(config.filter.value).length>1000||
          Array.from(config.filter.value).some(char=>{
            const code=char.codePointAt(0);
            return (code<=0x1F&&!['\t','\r','\n'].includes(char))||(code>=0x7F&&code<=0x9F)||
              (code>=0xD800&&code<=0xDFFF);
          }))fail();
      filter={column:config.filter.column,value:config.filter.value};
    }
    return {trimColumns:columns.filter(column=>trim.includes(column)),removeBlankRows:config.removeBlankRows,
      types,filter,keepColumns};
  }
  // A compact decimal identity also detects underflow and rounded subnormal
  // values. Exponents occur only in Number's own output, never user syntax.
  function transformDecimalIdentity(value){
    const negative=value.startsWith('-'),unsigned=value.replace(/^[+-]/,'');
    const [coefficient,power='0']=unsigned.split(/[eE]/),[integer,fraction='']=coefficient.split('.');
    let digits=(integer+fraction).replace(/^0+/,''),exponent=Number(power)-fraction.length;
    if(!digits)return {key:'0',digits:1};
    const trailing=digits.length-digits.replace(/0+$/,'').length;
    digits=digits.slice(0,digits.length-trailing);exponent+=trailing;
    return {key:(negative?'-':'')+digits+'e'+exponent,digits:digits.length};
  }
  function transformNumber(runtime,value,type,sourceRow,column){
    if(value==='')return null;
    const fail=reason=>{throw Error('Source row '+sourceRow+', column '+column+': '+reason);};
    if(!(type==='whole'?/^[+-]?\d+$/:/^[+-]?\d+(?:\.\d+)?$/).test(value))
      fail(type==='whole'
        ?'enter a whole number with no spaces, fraction, grouping separators or exponent.'
        :'enter a decimal number using a point for fractions and no spaces, grouping separators or exponent.');
    const identity=transformDecimalIdentity(value),number=Number(value);
    if(identity.digits>runtime.significant_digits||!Number.isFinite(number)||
        Math.abs(number)>Number.MAX_SAFE_INTEGER||
        (type==='whole'&&!Number.isSafeInteger(number))||
        transformDecimalIdentity(String(number)).key!==identity.key)
      fail('the value exceeds the safe numeric range or 15-significant-digit precision limit. Keep it as Text or correct the source.');
    return Object.is(number,-0)?0:number;
  }
  function transformImportedData(runtimeRef,snapshot,config){
    const runtime=transformRuntime(runtimeRef),input=transformSource(runtime,snapshot);
    const options=transformConfig(runtime,input.columns,config),trim=new Set(options.trimColumns);
    let records=input.rows.map((row,index)=>({sourceRow:index+2,
      values:row.map((value,column)=>trim.has(input.columns[column])?value.trim():value)}));
    if(options.removeBlankRows)records=records.filter(record=>!record.values.every(value=>value===''));
    // Convert every retained source value before any filtering/projection.
    records=records.map(record=>({...record,values:record.values.map((value,index)=>
      options.types[index].type==='text'?value:transformNumber(runtime,value,options.types[index].type,
        record.sourceRow,input.columns[index]))}));
    if(options.filter){
      const index=input.columns.indexOf(options.filter.column);
      records=records.filter(record=>record.values[index]===options.filter.value);
    }
    const indexes=options.keepColumns.map(column=>input.columns.indexOf(column));
    return {input,config:options,columns:options.keepColumns.slice(),
      columnTypes:indexes.map(index=>({...options.types[index]})),
      rows:records.map(record=>indexes.map(index=>record.values[index])),
      rowCount:records.length,columnCount:indexes.length,sourceRows:records.map(record=>record.sourceRow)};
  }
  function gradeTransform(rubricRef,exercise,snapshot,currentText,settings,config){
    const rubric=resolveRubric(rubricRef);
    if(rubric.engine!=='data-transform-foundations.v1')throw Error('A data-transformation rubric is required.');
    const lesson=resolveLesson({id:exercise?.lesson?.id,version:exercise?.lesson?.version});
    const runtime=transformRuntime(rubric.runtime),goal=lesson.goal;
    if(lesson.rubric.id!==rubric.id||lesson.rubric.version!==rubric.version||
        !runtime.lessons.some(ref=>ref.id===lesson.id&&ref.version===lesson.version)||
        !runtime.capabilities.includes(lesson.capability_id)||!['guided','independent'].includes(exercise.mode))
      throw Error('Transformation lesson and rubric do not match.');
    const baseline=previewDelimitedData(runtime.import_runtime,exercise.source,{delimiter:exercise.delimiter,headers:true});
    if(baseline.rowCount!==goal.sourceRows||!transformMatches(baseline.columns,goal.sourceColumns))
      throw Error('The sample source does not match the registered transformation lesson.');
    const expectedConfig={trimColumns:goal.trimColumns,removeBlankRows:goal.removeBlankRows,types:goal.types,
      filter:goal.filter==='first-group'?{column:'Group',value:baseline.rows[0][baseline.columns.indexOf('Group')].trim()}:null,
      keepColumns:goal.keepColumns};
    let current=null,options=null,expected=null;
    try{
      if(!transformRecord(settings,['delimiter','headers'])||settings.headers!==true)throw Error('Headers are required.');
      current=previewDelimitedData(runtime.import_runtime,currentText,settings);
      options=transformConfig(runtime,current.columns,config);
      expected=transformImportedData(rubric.runtime,current,options);
    }catch{}
    const preserved=!!current&&transformMatches(current.columns,baseline.columns)&&transformMatches(current.rows,baseline.rows);
    return result([
      {id:'source-records',label:'The current imported text preserves all seven source rows and five headers',passed:preserved},
      {id:'cleaning',label:'Trim Description and Group and remove only wholly blank rows',
        passed:!!options&&transformMatches(options.trimColumns,expectedConfig.trimColumns)&&options.removeBlankRows===expectedConfig.removeBlankRows},
      {id:'types',label:'Use the requested explicit type for every source column',
        passed:!!options&&transformMatches(options.types,expectedConfig.types)},
      {id:'shape',label:'Use the requested exact filter and keep columns in the requested order',
        passed:!!options&&transformMatches(options.filter,expectedConfig.filter)&&transformMatches(options.keepColumns,expectedConfig.keepColumns)},
      {id:'fresh-result',label:'The result matches the current valid source, settings and transformations',
        passed:!!expected&&transformMatches(snapshot,expected)},
    ]);
  }

  // F6C combines two independently validated text tables. No source is edited,
  // no match is discarded implicitly, and a failed operation returns no result.
  function combineRuntime(ref){
    if(!transformRecord(ref,['id','version']))throw Error('An exact combination runtime ID and version are required.');
    const runtime=resolveRuntime(ref);
    if(runtime.engine!=='bounded-data-combine.v1')throw Error('A data-combination runtime is required.');
    return runtime;
  }
  function combineSource(runtime,snapshot,side){
    if(!transformRecord(snapshot,['source','settings','columns','rows','rowCount','columnCount','byteLength'])||
        !transformRecord(snapshot.settings,['delimiter','headers'])||snapshot.settings.headers!==true)
      throw Error('Import the '+side+' source with its first row as headers before combining tables.');
    const source=previewDelimitedData(runtime.import_runtime,snapshot.source,snapshot.settings);
    if(!transformMatches(snapshot,source))
      throw Error('The '+side+' source snapshot does not match its text and settings. Import that source again.');
    return source;
  }
  function combineConfig(runtime,leftColumns,rightColumns,config){
    const fail=()=>{throw Error('Choose Append with an explicit source order, or Merge with a join kind, valid keys and at least one right column to expand.');};
    if(!plain(config))fail();
    const operation=Object.getOwnPropertyDescriptor(config,'operation');
    if(!operation||!operation.enumerable||!Object.hasOwn(operation,'value'))fail();
    if(operation.value==='append'){
      if(!transformRecord(config,['operation','order'])||!['left-first','right-first'].includes(config.order))fail();
      return {operation:'append',order:config.order};
    }
    if(operation.value!=='merge'||!transformRecord(config,['operation','join','leftKey','rightKey','expandColumns'])||
        !runtime.joins.includes(config.join)||!leftColumns.includes(config.leftKey)||!rightColumns.includes(config.rightKey)||
        !Array.isArray(config.expandColumns)||!config.expandColumns.length||config.expandColumns.length>rightColumns.length||
        !transformArray(config.expandColumns,config.expandColumns.length)||
        config.expandColumns.some(column=>!rightColumns.includes(column))||new Set(config.expandColumns).size!==config.expandColumns.length)fail();
    return {operation:'merge',join:config.join,leftKey:config.leftKey,rightKey:config.rightKey,expandColumns:config.expandColumns.slice()};
  }
  function combineImportedData(runtimeRef,leftSnapshot,rightSnapshot,config){
    const runtime=combineRuntime(runtimeRef),left=combineSource(runtime,leftSnapshot,'left'),right=combineSource(runtime,rightSnapshot,'right');
    const options=combineConfig(runtime,left.columns,right.columns,config),rows=[],provenance=[];
    let columns,diagnostics,plan;
    if(options.operation==='append'){
      const leftOnlyColumns=left.columns.filter(column=>!right.columns.includes(column));
      const rightOnlyColumns=right.columns.filter(column=>!left.columns.includes(column));
      columns=[...left.columns,...rightOnlyColumns];
      diagnostics={leftOnlyColumns,rightOnlyColumns};
      if(left.rowCount+right.rowCount>runtime.limits.rows)
        throw Error('The combined result exceeds the '+runtime.limits.rows+'-row limit. Reduce the source rows.');
    }else{
      columns=[...left.columns,...options.expandColumns.map(column=>'Right.'+column)];
      if(new Set(columns).size!==columns.length)
        throw Error('An expanded Right. column name already exists in the left source. Rename that source column before merging.');
      const leftKey=left.columns.indexOf(options.leftKey),rightKey=right.columns.indexOf(options.rightKey),index=new Map();
      right.rows.forEach((row,rowIndex)=>{
        const value=row[rightKey];if(!index.has(value))index.set(value,[]);index.get(value).push(rowIndex);
      });
      plan=left.rows.map(row=>index.get(row[leftKey])||[]);
      const leftMatchCounts=plan.map(matches=>matches.length),matchedPairs=leftMatchCounts.reduce((total,count)=>total+count,0);
      const unmatchedLeftRows=leftMatchCounts.filter(count=>count===0).length;
      if(matchedPairs+(options.join==='left'?unmatchedLeftRows:0)>runtime.limits.rows)
        throw Error('The combined result exceeds the '+runtime.limits.rows+'-row limit. Reduce the source rows or duplicate-key matches.');
      const matchedRight=new Set(plan.flat());
      diagnostics={matchedLeftRows:left.rowCount-unmatchedLeftRows,unmatchedLeftRows,
        unmatchedRightRows:right.rowCount-matchedRight.size,multipleMatchLeftRows:leftMatchCounts.filter(count=>count>1).length,
        matchedPairs,leftMatchCounts};
    }
    if(columns.length>runtime.limits.columns)
      throw Error('The combined result exceeds the '+runtime.limits.columns+'-column limit. Select fewer expanded columns.');
    const encoder=new TextEncoder(),sizes=new Map();
    function size(value){if(value===null)return 0;if(!sizes.has(value))sizes.set(value,encoder.encode(value).length);return sizes.get(value);}
    let bytes=columns.reduce((total,column)=>total+size(column),0);
    function append(values,leftRow,rightRow){
      bytes+=values.reduce((total,value)=>total+size(value),0);
      if(bytes>runtime.limits.bytes)
        throw Error('The combined result exceeds the '+runtime.limits.bytes+'-byte limit for headers and cell text. Reduce source rows or expanded columns.');
      rows.push(values);provenance.push({leftRow,rightRow});
    }
    if(bytes>runtime.limits.bytes)throw Error('The combined result headers exceed the '+runtime.limits.bytes+'-byte limit.');
    if(options.operation==='append'){
      for(const side of options.order==='left-first'?['left','right']:['right','left']){
        const source=side==='left'?left:right,positions=columns.map(column=>source.columns.indexOf(column));
        source.rows.forEach((row,index)=>append(positions.map(position=>position<0?null:row[position]),
          side==='left'?index+2:null,side==='right'?index+2:null));
      }
    }else{
      const expanded=options.expandColumns.map(column=>right.columns.indexOf(column));
      left.rows.forEach((row,index)=>{
        if(plan[index].length)for(const rightIndex of plan[index])
          append([...row,...expanded.map(column=>right.rows[rightIndex][column])],index+2,rightIndex+2);
        else if(options.join==='left')append([...row,...expanded.map(()=>null)],index+2,null);
      });
    }
    return {inputs:{left,right},config:options,columns,rows,rowCount:rows.length,columnCount:columns.length,provenance,diagnostics};
  }
  function gradeCombine(rubricRef,exercise,snapshot,currentSources,config){
    if(!transformRecord(rubricRef,['id','version']))throw Error('An exact combination rubric ID and version are required.');
    const rubric=resolveRubric(rubricRef);
    if(rubric.engine!=='data-combine-foundations.v1')throw Error('A data-combination rubric is required.');
    const lesson=resolveLesson({id:exercise?.lesson?.id,version:exercise?.lesson?.version});
    const runtime=combineRuntime(rubric.runtime),goal=lesson.goal;
    if(lesson.rubric.id!==rubric.id||lesson.rubric.version!==rubric.version||
        !runtime.lessons.some(ref=>ref.id===lesson.id&&ref.version===lesson.version)||
        !runtime.capabilities.includes(lesson.capability_id)||!['guided','independent'].includes(exercise.mode))
      throw Error('Combination lesson and rubric do not match.');
    const baseline={};
    for(const side of ['left','right']){
      const source=exercise.sources?.[side];
      baseline[side]=previewDelimitedData(runtime.import_runtime,source?.source,{delimiter:source?.delimiter,headers:true});
      if(baseline[side].rowCount!==goal[side+'Rows']||!transformMatches(baseline[side].columns,goal[side+'Columns']))
        throw Error('The sample sources do not match the registered combination lesson.');
    }
    let current=null,options=null,expected=null;
    try{
      if(!transformRecord(currentSources,['left','right']))throw Error('Both current sources are required.');
      const parsed={};
      for(const side of ['left','right']){
        const source=currentSources[side];
        if(!transformRecord(source,['text','settings'])||!transformRecord(source.settings,['delimiter','headers'])||source.settings.headers!==true)
          throw Error('Both sources require explicit first-row headers.');
        parsed[side]=previewDelimitedData(runtime.import_runtime,source.text,source.settings);
      }
      current=parsed;
      options=combineConfig(runtime,current.left.columns,current.right.columns,config);
      expected=combineImportedData(rubric.runtime,current.left,current.right,options);
    }catch{}
    const preserved=!!current&&['left','right'].every(side=>
      transformMatches(current[side].columns,baseline[side].columns)&&transformMatches(current[side].rows,baseline[side].rows));
    return result([
      {id:'source-records',label:'Both current sources preserve the original sample records and headers',passed:preserved},
      {id:'operation',label:'Choose the requested Append or Merge operation',passed:!!options&&options.operation===goal.config.operation},
      {id:'settings',label:goal.config.operation==='append'?'Append left-source records before right-source records':
        'Use Code with ReferenceCode, the requested join kind, and expand Category then Location',passed:!!options&&transformMatches(options,goal.config)},
      {id:'fresh-result',label:'The result and source-row trace match both current sources and the current settings',
        passed:!!expected&&transformMatches(snapshot,expected)},
    ]);
  }

  // F3 keeps typed records separate from order, formatting and hidden rows.
  // Every operation is pure, and rules never rewrite already-entered values.
  function tableRuntime(ref) {
    const runtime = resolveRuntime(ref);
    if (runtime.engine !== 'bounded-business-table.v1')
      throw Error('A business-table practice runtime is required.');
    return runtime;
  }
  const hasKeys = (value, keys) => plain(value) &&
    Object.keys(value).sort().join() === keys.slice().sort().join();
  const packedList = (value, max) => Array.isArray(value) && value.length <= max &&
    Object.keys(value).length === value.length &&
    Array.from({ length: value.length }, (_, index) => Object.hasOwn(value, index)).every(Boolean);
  const tableNumber = value => value === null ||
    (typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 1e12);
  const tableDate = value => value === null ||
    (Number.isSafeInteger(value) && value >= 61 && value <= 2958465);
  const shortText = (value, max) => typeof value === 'string' && value.length <= max;
  function tableId(value) {
    if (!shortText(value, 24)) return false;
    const match = /^[A-Za-z0-9][A-Za-z0-9_-]*$/.exec(value);
    return !!match && match[0].length === value.length;
  }
  function tableRows(runtime, rows) {
    if (!packedList(rows, runtime.row_count) || rows.length !== runtime.row_count ||
        rows.some(row => !hasKeys(row, tableColumns) ||
          !tableId(row.id) ||
          !shortText(row.item, 80) || !row.item.trim() || !shortText(row.status, 32) ||
          !['quantity', 'unitPrice', 'discount'].every(column => tableNumber(row[column])) ||
          !tableDate(row.shipDate)) || new Set(rows.map(row => row.id)).size !== runtime.row_count)
      throw Error('Use six complete records with unique SKU IDs and bounded typed values.');
    return rows;
  }
  function tableName(runtime, value) {
    // Released v1 keeps its 31-character policy; v2 explicitly opts into 32.
    if (typeof value !== 'string' || value.length > (runtime.table_name_max_length ?? 31)) return false;
    const match = /^[A-Za-z_][A-Za-z0-9_]{0,31}$/.exec(value);
    return !!match && match[0].length === value.length &&
      !/^(?:[A-Za-z]{1,3}[1-9][0-9]*|[RC]|R[1-9][0-9]*C[1-9][0-9]*)$/i.test(value);
  }
  function tableFilter(value) {
    return hasKeys(value, ['status', 'minimumQuantity']) &&
      (value.status === null || shortText(value.status, 32)) &&
      (value.minimumQuantity === null || (typeof value.minimumQuantity === 'number' &&
        Number.isFinite(value.minimumQuantity) && Math.abs(value.minimumQuantity) <= 1e12));
  }
  function validateTableState(runtime, state) {
    if (!hasKeys(state, ['schema_version', 'rows', 'order', 'formats', 'table', 'sort',
      'filters', 'filterVisibleIds', 'validation']) || state.schema_version !== 1)
      throw Error('Unsupported table worksheet state.');
    tableRows(runtime, state.rows);
    const ids = state.rows.map(row => row.id);
    if (!packedList(state.order, ids.length) || state.order.length !== ids.length ||
        new Set(state.order).size !== ids.length ||
        !state.order.every(id => ids.includes(id))) throw Error('Keep every SKU exactly once in the row order.');
    if (!hasKeys(state.formats, tableNumberColumns) ||
        !tableNumberColumns.every(column => tableFormats.includes(state.formats[column])))
      throw Error('Unsupported column format.');
    if (state.table !== null && (!hasKeys(state.table, ['name', 'range', 'headers', 'banded']) ||
        !tableName(runtime, state.table.name) || state.table.range !== 'A1:G7' ||
        state.table.headers !== true || typeof state.table.banded !== 'boolean'))
      throw Error('Create a named table over A1:G7 with the existing headers.');
    if (state.sort !== null && (!hasKeys(state.sort, ['column', 'direction']) ||
        !tableColumns.includes(state.sort.column) || !['asc', 'desc'].includes(state.sort.direction) || !state.table))
      throw Error('Unsupported table sort.');
    if (!tableFilter(state.filters)) throw Error('Unsupported table filter.');
    if (state.filterVisibleIds !== null && (!packedList(state.filterVisibleIds, ids.length) ||
        new Set(state.filterVisibleIds).size !== state.filterVisibleIds.length ||
        !state.filterVisibleIds.every(id => ids.includes(id)) || !state.table))
      throw Error('Unsupported filtered-row selection.');
    if (state.filterVisibleIds === null &&
        (state.filters.status !== null || state.filters.minimumQuantity !== null))
      throw Error('Apply the filter to establish its visible rows.');
    if (!hasKeys(state.validation, ['quantity', 'status']) ||
        typeof state.validation.quantity !== 'boolean' || typeof state.validation.status !== 'boolean')
      throw Error('Unsupported validation rules.');
    return state;
  }
  function copyTableState(state) {
    return { schema_version: 1, rows: state.rows.map(row => ({ ...row })), order: [...state.order],
      formats: { ...state.formats }, table: state.table && { ...state.table },
      sort: state.sort && { ...state.sort }, filters: { ...state.filters },
      filterVisibleIds: state.filterVisibleIds && [...state.filterVisibleIds],
      validation: { ...state.validation } };
  }
  function createTableState(runtimeRef, rows) {
    const runtime = tableRuntime(runtimeRef);
    tableRows(runtime, rows);
    return { schema_version: 1, rows: rows.map(row => ({ ...row })), order: rows.map(row => row.id),
      formats: Object.fromEntries(tableNumberColumns.map(column => [column, 'general'])),
      table: null, sort: null, filters: { status: null, minimumQuantity: null },
      filterVisibleIds: null, validation: { quantity: false, status: false } };
  }
  function quantityAllowed(value) {
    return Number.isSafeInteger(value) && value >= 0 && value <= 10000;
  }
  function filterMatches(row, filter) {
    return (filter.status === null || row.status === filter.status) &&
      (filter.minimumQuantity === null || (row.quantity !== null && row.quantity >= filter.minimumQuantity));
  }
  function compareTableValues(a, b, direction) {
    // A blank remains at the end in either direction; ties keep their prior order.
    const blankA = a === null || a === '', blankB = b === null || b === '';
    if (blankA || blankB) return blankA === blankB ? 0 : blankA ? 1 : -1;
    const left = typeof a === 'string' ? a.toUpperCase() : a;
    const right = typeof b === 'string' ? b.toUpperCase() : b;
    return (left < right ? -1 : left > right ? 1 : 0) * (direction === 'asc' ? 1 : -1);
  }
  function applyTableAction(runtimeRef, state, action) {
    const runtime = tableRuntime(runtimeRef);
    validateTableState(runtime, state);
    if (!plain(action) || typeof action.type !== 'string') throw Error('Choose a supported table action.');
    const next = copyTableState(state);
    if (action.type === 'set-format') {
      if (!hasKeys(action, ['type', 'column', 'format']) || !tableNumberColumns.includes(action.column) ||
          !tableFormats.includes(action.format)) throw Error('Choose a numeric column and supported number format.');
      next.formats[action.column] = action.format;
    } else if (action.type === 'create-table') {
      if (!hasKeys(action, ['type', 'name', 'range', 'headers', 'banded']) || !tableName(runtime, action.name))
        throw Error(runtime.version === 1
          ? 'Use a table name beginning with a letter or underscore, without spaces or cell references.'
          : 'Use a table name with 1–32 characters: start with A–Z, a–z or _, then use only those letters, digits or _. Spaces, cell-reference names and the single letters R or C are not supported in this practice.');
      if (action.range !== 'A1:G7' || action.headers !== true || typeof action.banded !== 'boolean')
        throw Error('This practice table must include A1:G7 and its existing header row.');
      next.table = { name: action.name, range: action.range, headers: action.headers, banded: action.banded };
    } else if (action.type === 'sort') {
      if (!hasKeys(action, ['type', 'column', 'direction']) || !tableColumns.includes(action.column) ||
          !['asc', 'desc'].includes(action.direction) || !next.table)
        throw Error('Create the table, then choose a column and sort direction.');
      const byId = new Map(next.rows.map(row => [row.id, row]));
      next.order = next.order.map((id, index) => ({ id, index })).sort((a, b) =>
        compareTableValues(byId.get(a.id)[action.column], byId.get(b.id)[action.column], action.direction) ||
        a.index - b.index).map(row => row.id);
      next.sort = { column: action.column, direction: action.direction };
    } else if (action.type === 'filter') {
      const filter = { status: action.status, minimumQuantity: action.minimumQuantity };
      if (!hasKeys(action, ['type', 'status', 'minimumQuantity']) || !tableFilter(filter) || !next.table)
        throw Error('Create the table, then choose a status and numeric minimum quantity.');
      next.filters = filter;
      next.filterVisibleIds = next.rows.filter(row => filterMatches(row, filter)).map(row => row.id);
    } else if (action.type === 'clear-filter') {
      if (!hasKeys(action, ['type'])) throw Error('Unsupported clear-filter action.');
      next.filters = { status: null, minimumQuantity: null }; next.filterVisibleIds = null;
    } else if (action.type === 'set-validation') {
      if (!hasKeys(action, ['type', 'column', 'enabled']) || !['quantity', 'status'].includes(action.column) ||
          typeof action.enabled !== 'boolean') throw Error('Choose the quantity or status validation rule.');
      next.validation[action.column] = action.enabled;
    } else if (action.type === 'edit-cell') {
      if (!hasKeys(action, ['type', 'rowId', 'column', 'value']) || !['quantity', 'status'].includes(action.column) ||
          typeof action.value !== 'string') throw Error('Edit a quantity or status using its SKU.');
      const row = next.rows.find(item => item.id === action.rowId);
      if (!row) throw Error('Choose an existing SKU.');
      let value;
      if (action.column === 'quantity') {
        value = syntax.numericCell(action.value, { allowBlank: true });
        if (next.validation.quantity && !quantityAllowed(value))
          throw Error('Quantity must be a whole number from 0 to 10000; blanks are not allowed.');
      } else {
        value = action.value;
        if (!shortText(value, 32)) throw Error('Use a status of at most 32 characters.');
        if (next.validation.status && !tableStatuses.includes(value))
          throw Error('Use the exact status Ready, Reserved or Shipped; blanks are not allowed.');
      }
      row[action.column] = value;
    } else throw Error('Unsupported table action.');
    validateTableState(runtime, next);
    return next;
  }
  function tableView(runtimeRef, state) {
    validateTableState(tableRuntime(runtimeRef), state);
    const byId = new Map(state.rows.map(row => [row.id, row]));
    return state.order.filter(id => state.filterVisibleIds === null || state.filterVisibleIds.includes(id))
      .map(id => ({ ...byId.get(id) }));
  }
  function inspectTableValidation(runtimeRef, state) {
    validateTableState(tableRuntime(runtimeRef), state);
    return state.rows.flatMap(row => [
      ...(state.validation.quantity && !quantityAllowed(row.quantity)
        ? [{ rowId: row.id, column: 'quantity', message: 'Use a whole quantity from 0 to 10000.' }] : []),
      ...(state.validation.status && !tableStatuses.includes(row.status)
        ? [{ rowId: row.id, column: 'status', message: 'Use the exact status Ready, Reserved or Shipped.' }] : []),
    ]);
  }
  function formatTableValue(runtimeRef, column, value, format) {
    tableRuntime(runtimeRef);
    if (!tableColumns.includes(column) || !tableFormats.includes(format)) throw Error('Unsupported column format.');
    if (!tableNumberColumns.includes(column)) {
      if (format !== 'general' || !shortText(value, column === 'item' ? 80 : 32))
        throw Error('Text fields use their original text.');
      return value;
    }
    if (!tableNumber(value) || (column === 'shipDate' && !tableDate(value)))
      throw Error('Use a bounded numeric value for this column.');
    if (value === null) return '';
    const number = digits => new Intl.NumberFormat('en-US', {
      minimumFractionDigits: digits, maximumFractionDigits: digits,
    }).format(value);
    if (format === 'general') return String(value);
    if (format === 'integer') return number(0);
    if (format === 'decimal') return number(2);
    if (format === 'jpy') return 'JPY ' + number(0);
    if (format === 'php') return 'PHP ' + number(2);
    if (format === 'percent') return new Intl.NumberFormat('en-US', {
      style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1,
    }).format(value);
    if (!tableDate(value)) return 'Date outside this practice';
    return new Date(Date.UTC(1899, 11, 30) + value * 86400000).toISOString().slice(0, 10);
  }
  function gradeTables(rubricRef, exercise, state) {
    const rubric = resolveRubric(rubricRef);
    if (!['table-foundations.v1', 'table-foundations.v2'].includes(rubric.engine))
      throw Error('A business-table rubric is required.');
    const runtime = tableRuntime(rubric.runtime);
    const lesson = resolveLesson({ id: exercise?.lesson?.id, version: exercise?.lesson?.version });
    if (lesson.rubric.id !== rubric.id || lesson.rubric.version !== rubric.version ||
        !runtime.lessons.some(ref => ref.id === lesson.id && ref.version === lesson.version) ||
        !runtime.capabilities.includes(lesson.capability_id) || !['guided', 'independent'].includes(exercise.mode) ||
        !['JPY', 'PHP'].includes(exercise.currency)) throw Error('Table lesson, currency and rubric must match.');
    tableRows(runtime, exercise.rows); validateTableState(runtime, state);
    const byId = new Map(state.rows.map(row => [row.id, row]));
    const sameIds = exercise.rows.every(row => byId.has(row.id));
    const original = sameIds && exercise.rows.every(row =>
      tableColumns.every(column => row[column] === byId.get(row.id)[column]));
    const criteria = [], add = (id, label, passed) => criteria.push({ id, label, passed: !!passed });
    if (lesson.id === 'number-formats') {
      for (const [column, expected] of Object.entries(lesson.goal.formats))
        add('format:' + column, column + ' uses the requested display format',
          state.formats[column] === (expected === 'scenario-currency' ? exercise.currency.toLowerCase() : expected));
    } else if (lesson.id === 'create-table') {
      add('table-created', 'All six records belong to a table with the existing headers', !!state.table);
      add('table-name', 'The table is named PracticeItems',
        rubric.engine === 'table-foundations.v1' ? state.table?.name === lesson.goal.table.name
          : state.table?.name.toLowerCase() === lesson.goal.table.name.toLowerCase());
      add('table-banding', 'Banded table rows are enabled', state.table?.banded === true);
    } else if (lesson.id === 'sort-records') {
      add('sort-setting', 'Quantity is selected for a smallest-to-largest sort',
        state.sort?.column === lesson.goal.sort.column && state.sort?.direction === lesson.goal.sort.direction);
      const current = state.order.map(id => byId.get(id));
      add('numeric-row-order', 'Complete records are in numeric quantity order',
        current.every((row, i) => !i || compareTableValues(current[i - 1].quantity, row.quantity, 'asc') <= 0));
      add('all-records-visible', 'All six records remain visible', tableView(rubric.runtime, state).length === 6);
    } else if (lesson.id === 'filter-records') {
      add('filter-status', 'The status filter selects Ready', state.filters.status === lesson.goal.filters.status);
      add('filter-quantity', 'The quantity filter requires at least 5',
        state.filters.minimumQuantity === lesson.goal.filters.minimumQuantity);
      const expected = state.rows.filter(row => filterMatches(row, lesson.goal.filters)).map(row => row.id).sort();
      const visible = tableView(rubric.runtime, state).map(row => row.id).sort();
      add('matching-records-visible', 'Only records matching both conditions are visible',
        expected.length === visible.length && expected.every((id, i) => id === visible[i]));
    } else if (lesson.id === 'validate-entry') {
      add('validation:quantity', 'Quantity requires a whole number from 0 to 10000', state.validation.quantity);
      add('validation:status', 'Status requires Ready, Reserved or Shipped', state.validation.status);
      add('valid-quantities', 'All existing quantities satisfy the requested rule', state.rows.every(row => quantityAllowed(row.quantity)));
      add('valid-statuses', 'All existing statuses satisfy the requested list', state.rows.every(row => tableStatuses.includes(row.status)));
    }
    add('record-identities', 'All six original SKU records are retained', sameIds);
    if (exercise.mode === 'independent') add('original-records', 'Every original value stays with its SKU', original);
    return result(criteria);
  }
  function formulaMatches(actual, expected) {
    const a = syntax.parse(actual), b = syntax.parse(expected);
    return !!a && !!b && a.canonical === b.canonical;
  }
  function numberMatches(actual, expected) {
    try { return syntax.numericCell(actual) === Number(expected); }
    catch { return false; }
  }
  function sameInputs(actual, expected, policy) {
    try { numeric(actual, policy); numeric(expected, policy); }
    catch { return false; }
    return actual.every((value, index) => value.trim() === ''
      ? expected[index].trim() === ''
      : expected[index].trim() !== '' && numberMatches(value, expected[index]));
  }
  function bounded(value, limit) {
    if (typeof value === 'boolean' || value === null) return value;
    return typeof value === 'string' ? value.slice(0, limit) : null;
  }
  function checkWorksheetCriterion(criterion, state, limit, depth = 0) {
    if (!criterion || typeof criterion !== 'object' || depth > 8)
      throw Error('Unsupported worksheet criterion.');
    if (criterion.all) {
      if (!Array.isArray(criterion.all) || !criterion.all.length || criterion.all.length > 32)
        throw Error('Unsupported grouped criterion.');
      const children = criterion.all.map(child => checkWorksheetCriterion(child, state, limit, depth + 1));
      return { passed: children.every(child => child.passed), response: children.map(child => child.response) };
    }
    const actual = bounded(criterion.cell
      ? state.cells?.[criterion.cell]?.[criterion.property] : state[criterion.property], limit);
    let passed;
    if (criterion.property === 'formula') passed = formulaMatches(actual, criterion.expected);
    else if (typeof criterion.expected === 'boolean') passed = actual === criterion.expected;
    else if (typeof criterion.expected === 'string' && /^-?\d+(?:\.\d+)?$/.test(criterion.expected))
      passed = numberMatches(actual, criterion.expected);
    else passed = actual === criterion.expected;
    return { passed, response: { cell: criterion.cell ?? null, property: criterion.property, value: actual } };
  }
  function checkCriterion(rubricRef, criterion, state) {
    const rubric = resolveRubric(rubricRef);
    if (rubric.engine !== 'worksheet-criteria.v1') throw Error('A worksheet criterion rubric is required.');
    return checkWorksheetCriterion(criterion, state, rubric.response_limit);
  }
  function result(criteria) {
    const score = criteria.filter(item => item.passed).length;
    return { score, maxScore: criteria.length, passed: score === criteria.length, criteria };
  }
  function gradeFormula(rubricRef, exercise, formula, values) {
    const rubric = resolveRubric(rubricRef);
    if (rubric.engine !== 'formula-foundations.v1') throw Error('A formula lesson rubric is required.');
    const lesson = resolveLesson({ id: exercise?.lesson?.id, version: exercise?.lesson?.version });
    if (lesson.rubric.id !== rubric.id || lesson.rubric.version !== rubric.version ||
        !['guided', 'independent'].includes(exercise.mode))
      throw Error('Formula lesson and rubric do not match.');
    const runtime = resolveRuntime(rubric.runtime);
    if (!runtime.lessons.some(ref => ref.id === lesson.id && ref.version === lesson.version) ||
        !runtime.capabilities.includes(lesson.capability_id))
      throw Error('Formula lesson is not supported by this runtime version.');
    let evaluated = null;
    try { evaluated = evaluateFormula(rubric.runtime, formula, values); } catch {}
    const criteria = [
      { label: 'Correct function and B2:B4 range', passed: formulaMatches(formula, lesson.worksheet.formula) },
      { label: 'Valid calculation for the entered formula', passed: !!evaluated && !evaluated.error },
    ];
    if (exercise.mode === 'independent')
      criteria.push({ label: 'Original exercise inputs preserved', passed: sameInputs(values, exercise.values, runtime.input_policy) });
    return { ...result(criteria), evaluated };
  }
  function assignedBaseline(rows) {
    if (!Array.isArray(rows) || rows.length !== 3 ||
        Object.keys(rows).length !== 3 || ![0, 1, 2].every(i => Object.hasOwn(rows, i)) ||
        rows.some(row => !Array.isArray(row) || typeof row[1] !== 'number' ||
          !Number.isFinite(row[1]) || Math.abs(row[1]) > 1e12))
      throw Error('Unsupported assigned SUM dataset.');
    return rows.map(row => String(row[1]));
  }
  function toolEvidence(state) {
    const keys = ['bold', 'fill', 'border', 'copy_used'];
    if (!state || Object.getPrototypeOf(state) !== Object.prototype ||
        Object.keys(state).length !== keys.length ||
        !keys.every(key => Object.hasOwn(state, key) && typeof state[key] === 'boolean'))
      throw Error('Invalid saved worksheet tools.');
    return state;
  }
  function gradeAssigned(rubricRef, activity, rows, values, formula, toolState) {
    const rubric = resolveRubric(rubricRef);
    if (rubric.engine !== 'assigned-practice.v1' || !rubric.activities.includes(activity))
      throw Error('Unsupported assigned practice rubric or activity.');
    const runtime = resolveRuntime(rubric.runtime);
    const sum = runtime.capabilities.map(resolveCapability).find(item => item.kind === 'formula');
    const original = assignedBaseline(rows), target = [...original];
    const inputs = Array.isArray(values) && values.length === 3 &&
      Object.keys(values).length === 3 && [0, 1, 2].every(i => Object.hasOwn(values, i)) ? values : [];
    if (activity === 'independent-match-v1' || activity === 'independent-copy-v1')
      target[1] = original[0];
    const labels = ['B2 retains the original value',
      activity === 'guided-sum-v1' ? 'B3 retains the original value' : 'B3 matches the original B2',
      'B4 retains the original value', 'SUM formula uses B2:B4'];
    const passed = target.map((expected, index) => numberMatches(inputs[index], expected));
    passed.push(formulaMatches(formula, sum.worksheet.formula));
    if (activity === 'independent-format-v1') {
      const tools = toolEvidence(toolState);
      labels.splice(0, labels.length, 'A1 is bold', 'A1 has yellow fill', 'A1 has borders', 'All original numeric values preserved');
      passed.splice(0, passed.length, tools.bold, tools.fill, tools.border,
        original.every((expected, index) => numberMatches(inputs[index], expected)));
    } else if (activity === 'independent-copy-v1') {
      labels.push('Used Ribbon Copy B2 and Paste B3');
      passed.push(toolEvidence(toolState).copy_used);
    }
    return result(labels.map((label, index) => ({ label, passed: passed[index] })));
  }
  global.CommonplaceExcelCurriculum = Object.freeze({
    listLessons: runtimeRef => clone(runtimeRef === undefined
      ? lessons : resolveRuntime(runtimeRef).lessons.map(resolveLesson)),
    resolveLesson, resolveCapability, resolveRuntime, resolveRubric,
    evaluateFormula, gradeFormula, checkCriterion, gradeAssigned,
    parseReferenceFormula, copyReferenceFormula, evaluateReferenceFormula, gradeReferences,
    parseDecisionFormula, evaluateDecisionFormula, gradeDecision,
    validateConditionalRule, conditionalView, gradeConditional,
    parseLookupFormula, evaluateLookupFormula, gradeLookup,
    parseSummaryFormula, evaluateSummaryFormula, gradeSummary,
    validatePivotLayout, capturePivotSource, pivotView, gradePivot,
    validateChartConfig, captureChartSource, chartView, gradeChart,
    previewDelimitedData, gradeImport, transformImportedData, gradeTransform, combineImportedData, gradeCombine,
    createTableState, applyTableAction, tableView, inspectTableValidation, formatTableValue, gradeTables,
  });
})(typeof window === 'undefined' ? globalThis : window);
