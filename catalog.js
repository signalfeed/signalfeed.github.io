// Display terms only. Checkout destinations use a separate, fixed allowlist.
(() => {
  const items = [
    ['dashboard','Sales dashboard',75,'Filter one clean table by month and region in Excel. Up to 300 rows, four products and four regions in one year and currency.','5 calendar days','Reports and slides'],
    ['monthly','Monthly Excel reporting',null,'See what changed since last month in a reusable Excel report. Start with one report and request the next only when needed.','One report first · no subscription','Reports and slides'],
    ['motion','Short animation',null,'US$125 for one idea animated in up to 15 seconds. On-screen copy, two silent MP4s (wide and vertical), a cover still and one round of written changes. Custom illustration and interactive sites are quoted separately.','About a week after payment and approval of the brief and materials','Reports and slides'],
    ['presentation','PowerPoint slide deck',null,'Turn your notes and figures into editable slides for a specific audience. Tell us the decision, slide count and deadline.','Timing by scope','Reports and slides'],
    ['research','Market research brief',125,'Compare up to five published figures in a sourced Excel table and a two-page brief. We confirm the sources first.','7 calendar days','Reports and slides'],
    ['infographic','One-page infographic',65,'Turn up to 50 values in one unit into an editable presentation page, a PDF and a high-resolution image.','4 calendar days','Reports and slides'],
    ['consolidate','Combine Excel reports',null,'Combine matching sheets or exports in one workbook. Get source labels, checked totals and a list of rows that need attention.','Timing by scope','Reports and slides'],
    ['analysis','Data analysis',null,'Get the figures behind a question, with an explanation of what changed. Ask for a spreadsheet alone or add a visual.','Timing by scope','Business analysis'],
    ['strategy','Business strategy and planning',null,'Compare pricing, market or growth options in a decision brief or editable model. See the assumptions behind each scenario.','Timing by scope','Business analysis'],
    ['process','Business process improvement',null,'Trace a workflow from start to finish. Identify delays and repeated work, with a process map or a checklist for the next handoff.','Timing by scope','Business analysis'],
    ['scenario','Break-even analysis',null,'Get an editable Excel model showing how many sales cover costs at different prices. The model doesn’t predict demand.','Timing by scope','Business analysis'],
    ['variance','Budget vs. actuals',null,'See where spending ran over or under budget. Compare matching categories for the same period and flag missing entries.','Timing by scope','Business analysis'],
    ['pricing','Pricing analysis',95,'Compare up to three discounts on one product. Get an Excel model and a two-page brief showing how many sales would protect revenue.','5 calendar days','Business analysis'],
    ['mix','Sales mix analysis',null,'Compare each product’s share of units sold with its share of revenue. See how the mix changed between periods.','Timing by scope','Business analysis'],
    ['competitors','Competitor comparison',null,'Compare rival stores side by side using dated public sources. Choose the products, prices or policies that matter to you.','Timing by scope','Business analysis'],
    ['invoices','Invoice reconciliation',null,'Match two non-sensitive lists by invoice number and amount. Get a separate list of missing, duplicate and mismatched entries. No payments or accounting advice.','Timing by scope','Business analysis'],
    ['inventory','Inventory reorder report',null,'See which products meet your reorder thresholds and which rows need attention. You decide what to order. No automatic purchases.','Timing by scope','Custom projects'],
    ['cleanup','Product code reconciliation',null,'Compare two similarly structured price exports by exact product code. See price changes, missing codes, duplicates and invalid rows.','Timing by scope','Custom projects'],
    ['automation','Excel workflow automation',null,'Describe a repeated task and the output you want. We can assess whether a VBA macro fits. Any macro depends on testing in your required Excel version.','Timing by scope','Custom projects'],
    ['cleanrows','Spreadsheet cleanup',null,'Standardize dates, labels and number formats. Flag duplicates and incomplete rows against rules you approve. Keep a copy of the original values.','Timing by scope','Custom projects'],
    ['formulas','Excel formula repair',null,'Fix broken calculations and check results against examples you provide. Share the expected result and Excel version. No protected files or macros.','Timing by scope','Custom projects'],
    ['customweb','Website or calculator',null,'Give visitors a way to compare options, estimate a cost or search a collection. Tell us what they should be able to do.','Timing by scope','Custom projects'],
    ['pdfcheck','PDF accessibility report',49,'See failed PDF/UA-1 rules and whether to rebuild one public PDF up to 200 pages. No repairs or certification.','2 business days after payment and link','PDF accessibility',true],
    ['rebuild','PDF remediation',null,'Rebuild a text-based PDF with tags and a PDF/UA-1 report. Send a public link. No scans, forms, complex layouts or manual audits.','Timing by scope','PDF accessibility'],
    ['pdfexcel','PDF tables to Excel',null,'Turn tables from a text-based PDF into editable Excel rows. Check columns and totals against the source. Send a public link. No scans or private records.','Timing by scope','PDF accessibility'],
    ['sizing','Website PDF estimate',149,'Estimate page volume and flag potential accessibility issues on one public website. Add your site link. We’ll confirm at least 20 PDFs are measurable before payment.','3 business days after payment','PDF accessibility']
  ];
  window.sfCatalog = Object.freeze(items.map(([id,title,price,detail,timing,group,ready=false]) =>
    Object.freeze({id,title,price,detail,timing,group,ready})));
})();
