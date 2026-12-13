// Display terms only. Checkout destinations use a separate, fixed allowlist.
(() => {
  const items = [
    ['dashboard','Sales dashboard',75,'Filter one clean table by month and region in Excel. Up to 300 rows, four products and four regions in one year and currency.','5 calendar days','Analysis & reporting'],
    ['pricing','Pricing analysis',95,'Compare up to three discounts on one product. Get an Excel model and a two-page brief showing how many sales would protect revenue.','5 calendar days','Analysis & reporting'],
    ['research','Market research brief',125,'Compare up to five published figures in a sourced Excel table and a two-page brief. We confirm the sources first.','7 calendar days','Analysis & reporting'],
    ['infographic','One-page infographic',65,'Turn up to 50 values in one unit into an editable presentation page, a PDF and a high-resolution image.','4 calendar days','Analysis & reporting'],
    ['monthly','Monthly performance report',null,'See the largest changes between two periods of sales or ad results. Get a reusable report. Order another month only when you need it.','One report first · no subscription','Custom projects'],
    ['cleanup','Spreadsheet cleanup',null,'Standardize columns and flag duplicates, or compare two price lists by product code. Describe the row count and the rules that matter.','Timing by scope','Custom projects'],
    ['presentation','Presentation or proposal',null,'Turn notes, research and figures into a clear case for a decision. Specify the audience, length and deadline.','Timing by scope','Custom projects'],
    ['customweb','Website or interactive tool',null,'Let visitors compare options, estimate a cost or explore a searchable collection.','Timing by scope','Custom projects'],
    ['automation','Workflow automation',null,'Combine recurring exports, flag exceptions or prepare the next report. Tell us what goes in and what should come out.','Timing by scope','Custom projects'],
    ['pdfcheck','PDF accessibility check',49,'Get a list of failed checks and a written recommendation for one public PDF of up to 200 pages. No repairs or certification.','2 business days after payment and link','Reports & ready-to-use tools',true],
    ['income','Income and expense tracker',12,'Track income, expenses, monthly net and category totals in a reusable Excel workbook.','Download after payment','Reports & ready-to-use tools',true],
    ['leave','Time off tracker',12,'Plan coverage and track remaining leave, pending requests and absences in Excel.','Download after payment','Reports & ready-to-use tools',true],
    ['templates','Meeting document kit',24,'Get editable templates for an agenda, minutes, a notice and a budget, plus web versions of all four.','Download after payment','Reports & ready-to-use tools',true]
  ];
  window.sfCatalog = Object.freeze(items.map(([id,title,price,detail,timing,group,ready=false]) =>
    Object.freeze({id,title,price,detail,timing,group,ready})));
})();
