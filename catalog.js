// Display terms only. Checkout destinations use a separate, fixed allowlist.
(() => {
  const items = [
    ['dashboard','Sales dashboard',75,'Track the numbers that matter to you. See where performance is changing and explore the figures behind it.','5 calendar days','Reports and slides'],
    ['monthly','Monthly Excel reporting',null,'See how results compare with your goals or an earlier period. Get a reusable report you can update on your schedule. No subscription.','One report first · no subscription','Reports and slides'],
    ['motion','Short animation',null,'Bring a product, process or idea to life with a short animation built around what you want people to remember.','About a week after payment and approval of the brief and materials','Reports and slides'],
    ['presentation','PowerPoint slide deck',null,'Help an audience understand an idea, follow a recommendation or make a decision. Start with rough notes or an existing deck.','Timing by scope','Reports and slides'],
    ['research','Market research brief',125,'Explore a market, compare competitors or check an assumption against published evidence. See the sources and where the evidence falls short.','7 calendar days','Reports and slides'],
    ['infographic','One-page infographic',65,'Give readers a clear picture of a pattern, comparison or finding. We’ll design the visual around your audience and where they’ll see it.','4 calendar days','Reports and slides'],
    ['consolidate','Combine Excel reports',null,'Bring information from different files into one workbook. Trace figures to their source and see which totals or records need attention.','Timing by scope','Reports and slides'],
    ['analysis','Data analysis',null,'Find patterns, explain changes or test a hunch. Get the numbers and a clear explanation in a format you can use.','Timing by scope','Business analysis'],
    ['strategy','Business strategy and planning',null,'Weigh pricing options, plan for growth or decide where to invest. See the trade-offs and which assumptions matter most.','Timing by scope','Business analysis'],
    ['process','Business process improvement',null,'Make a process easier to run. Find delays, simplify handoffs and identify steps worth automating.','Timing by scope','Business analysis'],
    ['scenario','Break-even analysis',null,'See what it would take to cover costs or reach a target. Change the assumptions in an editable model. It doesn’t predict demand.','Timing by scope','Business analysis'],
    ['variance','Budget vs. actuals',null,'Find the biggest gaps between plans and results, see what contributed and decide where to adjust.','Timing by scope','Business analysis'],
    ['pricing','Pricing analysis',95,'Set rates, compare pricing options or see how a change could affect revenue and margins.','5 calendar days','Business analysis'],
    ['mix','Sales mix analysis',null,'See which products, services or customer groups account for a shift in sales. We’ll agree how to account for returns and discounts.','Timing by scope','Business analysis'],
    ['competitors','Competitor comparison',null,'See how your offer compares on the factors your customers care about. We’ll show what dated public sources support and flag any gaps.','Timing by scope','Business analysis'],
    ['invoices','Invoice reconciliation',null,'Find what’s missing, duplicated or different across invoice records. We can match by invoice number and amount or discuss your own rules. No payments or accounting advice.','Timing by scope','Business analysis'],
    ['inventory','Inventory reorder report',null,'Plan what to reorder and when. Compare demand, delivery times and stock levels using your own rules. No automatic purchases.','Timing by scope','Custom projects'],
    ['cleanup','Product code reconciliation',null,'Check changes across catalogs or price lists. Match by exact product code or ask about a different matching rule. See which entries need attention.','Timing by scope','Custom projects'],
    ['automation','Excel workflow automation',null,'Spend less time moving data or repeating calculations. We’ll assess which steps can be automated. Macros require testing in your required Excel version.','Timing by scope','Custom projects'],
    ['cleanrows','Spreadsheet cleanup',null,'Make inconsistent spreadsheets easier to use. Tell us how entries should look and which problems to flag. Original values stay available.','Timing by scope','Custom projects'],
    ['formulas','Excel formula repair',null,'Get the calculations in your workbook working as intended. We’ll check results against examples you provide. No protected files or macros.','Timing by scope','Custom projects'],
    ['customweb','Website or custom tool',null,'Build or improve a website or interactive tool around what your visitors or team need to do.','Timing by scope','Custom projects'],
    ['editing','Film editing',null,'Turn your footage into a captioned short for $25 or four for $80. Creator videos cost $45 for up to 6 finished minutes, then $5 per additional minute. Multi-hour edits welcome. Podcast audio starts at $75. One round of revisions is included.','Timing by scope','Custom projects'],
    ['pdfcheck','PDF accessibility report',49,'Find out which automated PDF/UA-1 checks failed and whether rebuilding would help. Covers one public PDF up to 200 pages. No repairs or certification.','2 business days after payment and link','PDF accessibility',true],
    ['rebuild','PDF remediation',null,'Make a text-based PDF easier to navigate with tags and a PDF/UA-1 report. Send a public link. No scans, forms, complex layouts or manual audits.','Timing by scope','PDF accessibility'],
    ['pdfexcel','PDF tables to Excel',null,'Use information from text-based PDF tables in a spreadsheet you can sort, filter and update. Public links only. No scans or private records.','Timing by scope','PDF accessibility'],
    ['sizing','Website PDF estimate',149,'Estimate the size of a website’s PDF backlog and likely accessibility issues. We’ll confirm at least 20 measurable PDFs on one public site before quoting.','3 business days after payment','PDF accessibility']
  ];
  // The form and chooser share one description. Exact deliverables apply to
  // the named package only. A broader brief gets its own written quote.
  const packages = {
    dashboard:'An editable Excel sales dashboard with filters by month and region, an update guide and a totals check. One clean table of up to 300 rows, four products, four regions, one year and one currency. Excludes cleanup, macros and live connections.',
    pricing:'An editable Excel model and a two-page PDF comparing up to three discounts on one product. See the sales volume needed to keep revenue steady. This package doesn’t forecast demand or calculate profit.',
    research:'One question, up to five published figures, an Excel source table and a two-page PDF with a chart. We confirm sources first. Excludes interviews, paid databases and original forecasts.',
    infographic:'One editable PowerPoint slide, a high-resolution PNG and a PDF, based on a clean table of up to 50 values in one unit. Excludes research, cleanup and custom illustration.',
    motion:'One idea in up to 15 seconds, with on-screen copy, two silent MP4s (wide and vertical), a cover still and one round of written changes. Custom illustration and interactive sites are quoted separately.'
  };
  window.sfCatalog = Object.freeze(items.map(([id,title,price,detail,timing,group,ready=false]) =>
    Object.freeze({id,title,price,detail,timing,group,ready,
      packageScope:packages[id], packagePrice:id === 'motion' ? 125 : price,
      packageTiming:!packages[id] ? undefined : id === 'motion' ? timing + '.' :
        timing + ' after payment and receipt of agreed materials. Includes one layout or label revision.'})));
})();
