// Display terms only. Checkout destinations use a separate, fixed allowlist.
(() => {
  const items = [
    ['dashboard','Sales dashboard',75,'Filter one clean table by month and region in Excel. Up to 300 rows, four products and four regions in one year and currency.','5 calendar days','Analysis & reporting'],
    ['presentation','PowerPoint slide deck',null,'Turn your notes and figures into editable slides for a specific audience. Tell us the decision, slide count and deadline.','Timing by scope','Analysis & reporting'],
    ['variance','Budget vs. actuals',null,'See where spending ran over or under budget. Compare matching categories for the same period and flag missing entries.','Timing by scope','Analysis & reporting'],
    ['pricing','Pricing analysis',95,'Compare up to three discounts on one product. Get an Excel model and a two-page brief showing how many sales would protect revenue.','5 calendar days','Analysis & reporting'],
    ['mix','Sales mix analysis',null,'Compare each product’s share of units sold with its share of revenue. See how the mix changed between periods.','Timing by scope','Analysis & reporting'],
    ['scenario','Break-even analysis',null,'See how many units would cover your costs under different prices and cost assumptions. The model doesn’t predict demand.','Timing by scope','Analysis & reporting'],
    ['research','Market research brief',125,'Compare up to five published figures in a sourced Excel table and a two-page brief. We confirm the sources first.','7 calendar days','Analysis & reporting'],
    ['competitors','Competitor comparison',null,'Compare rival stores side by side using dated public sources. Choose the products, prices or policies that matter to you.','Timing by scope','Analysis & reporting'],
    ['infographic','One-page infographic',65,'Turn up to 50 values in one unit into an editable presentation page, a PDF and a high-resolution image.','4 calendar days','Analysis & reporting'],
    ['inventory','Inventory reorder report',null,'See which products meet your reorder thresholds and which rows need attention. You decide what to order. No automatic purchases.','Timing by scope','Custom projects'],
    ['cleanup','Product code reconciliation',null,'Compare two similarly structured price exports by exact product code. See price changes, missing codes, duplicates and invalid rows.','Timing by scope','Custom projects'],
    ['monthly','Monthly Excel reporting',null,'See what changed since last month in a reusable Excel report. Start with one report and request the next only when needed.','One report first · no subscription','Custom projects'],
    ['automation','Excel workflow automation',null,'Describe a repeated task and the output you want. We can assess whether a VBA macro fits. Any macro depends on testing in your required Excel version.','Timing by scope','Custom projects'],
    ['customweb','Website or calculator',null,'Give visitors a way to compare options, estimate a cost or search a collection. Tell us what they should be able to do.','Timing by scope','Custom projects'],
    ['pdfcheck','PDF accessibility check',49,'Get a list of failed checks and a written recommendation for one public PDF of up to 200 pages. No repairs or certification.','2 business days after payment and link','PDF accessibility',true]
  ];
  window.sfCatalog = Object.freeze(items.map(([id,title,price,detail,timing,group,ready=false]) =>
    Object.freeze({id,title,price,detail,timing,group,ready})));
})();
