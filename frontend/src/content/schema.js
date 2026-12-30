// Everything on the website the admin can edit (Admin → Website content), section by section.
// Each field's `default` is the site's built-in text or picture: it shows until the admin saves something else, and
// "Reset to original" brings it back. The admin page builds its forms from this list, so a new field added here is
// editable straight away.
//
// Field types: text, textarea, rich (paragraphs, lists and links, see components/RichText.jsx), image, video,
// number, toggle, select (with `options`), list (with `fields` for each item; `fixed` lists can't grow or shrink).
// Link fields are named `to`, `link` or `..._link`; the server refuses links that aren't site paths or web addresses.

const ICONS = [['shield', 'Shield'], ['leaf', 'Leaf'], ['drop', 'Drop'], ['foam', 'Foam'], ['lock', 'Lock'], ['truck', 'Truck'], ['back', 'Return arrow'], ['chat', 'Speech bubble']]

const item = (fields, values) => values.map((v) => Object.fromEntries(fields.map((f, i) => [f, v[i]])))
const LINK = [{ name: 'label', label: 'Text', type: 'text' }, { name: 'to', label: 'Goes to', type: 'text', hint: 'A page of the site such as /products, or a full web address' }]

// Placeholders the admin can type into text; the site fills them in from Admin → Settings.
export const TOKENS = [
  ['{fee}', 'shipping charge'], ['{free_shipping}', 'the free-shipping sentence, or nothing while it is off'],
  ['{email}', 'contact email'], ['{phone}', 'contact phone'], ['{hours}', 'business hours'], ['{year}', 'this year'],
]

export const SECTIONS = [
  {
    key: 'brand', title: 'Brand & logos', hint: 'Your name, logos and how the site appears in browser tabs and search results.',
    fields: [
      { name: 'site_name', label: 'Business name', type: 'text', default: 'EcoGloss' },
      { name: 'logo', label: 'Logo', type: 'image', default: '/logo.svg', hint: 'For light backgrounds: the menu bar, the footer and the contact page.' },
      { name: 'logo_light', label: 'Logo for dark backgrounds', type: 'image', default: '/logo-white.svg', hint: 'The sign-in window and the admin menu.', dark: true },
      { name: 'favicon', label: 'Browser tab icon', type: 'image', default: '/logo.png', hint: 'A square picture works best.' },
      { name: 'page_title', label: 'Browser tab title', type: 'text', default: 'EcoGloss – Premium Eco-Friendly Car Shampoo' },
      { name: 'meta_description', label: 'Description for search engines', type: 'textarea', default: 'EcoGloss – premium, pH-balanced, eco-friendly car shampoo. Bring back that showroom glow with every wash.' },
    ],
  },
  {
    key: 'menu', title: 'Menu', hint: 'The links in the top menu bar, and in the tab bar on phones.',
    fields: [
      { name: 'links', label: 'Menu links', type: 'list', itemLabel: 'link', fields: LINK, default: item(['label', 'to'], [['Explore', '/'], ['Products', '/products'], ['Contact', '/contact']]) },
    ],
  },
  {
    key: 'hero', title: 'Home: top banner', hint: 'The 3D bottles at the top of the home page take turns, one product after another. Each product has its own text, shown while its bottles are in view.',
    fields: [
      {
        name: 'slides', label: 'Products', type: 'list', fixed: true, itemTitles: ['UTR & CLR bottles', 'PRO bottles', 'Premium Car Shampoo bottle'],
        fields: [
          { name: 'label', label: 'Small line above', type: 'text' },
          { name: 'headline', label: 'Headline', type: 'textarea', rows: 3, hint: 'Each line of text here is a line of the headline.' },
          { name: 'text', label: 'Text', type: 'textarea' },
          { name: 'link', label: 'Button goes to', type: 'text', hint: 'The product\'s page, such as /products/foam-cannon' },
        ],
        default: item(['label', 'headline', 'text', 'link'], [
          ['EcoGloss UTR & CLR, 500 ml', 'Professional results\nwith every wash.', 'Our pH-balanced formula is safe for all paint types and ceramic coatings.', '/products/foam-cannon'],
          ['EcoGloss PRO, 500 ml', 'Bring back that\nshowroom glow with\nevery wash', 'Rich, luxurious lather, compatible with most pressure washers.', '/products/premium-wash'],
          ['EcoGloss Premium Car Shampoo, 500 ml', 'Long-lasting shine.\nRich foaming action.', 'Protects paint and coatings, with a pH-balanced formula.', '/products/ecogloss-premium-car-shampoo'],
        ]),
      },
      { name: 'seconds', label: 'Seconds each product stays', type: 'number', default: 3, min: 2, max: 30 },
      { name: 'button_label', label: 'Button text', type: 'text', default: 'Shop now' },
      { name: 'reset_label', label: '"Clean up" link', type: 'text', default: 'Clean it up', hint: 'Shown after a visitor opens a bottle and spills it.' },
      { name: 'fallback_image', label: 'Picture when 3D can\'t run', type: 'image', default: '/product/2.jpg', hint: 'Shown instead of the 3D bottles on devices that can\'t display them.' },
    ],
  },
  {
    key: 'home', title: 'Home: page', hint: 'Everything on the home page below the top banner.',
    fields: [
      { name: 'marquee', label: 'Scrolling words', type: 'list', itemLabel: 'word', fields: [{ name: 'text', label: 'Text', type: 'text' }], default: item(['text'], [['pH-Balanced'], ['Biodegradable'], ['Plant-Based'], ['Ceramic-Safe'], ['Rich Foam'], ['Concentrated'], ['Showroom Glow']]) },
      { name: 'range_title', label: 'Products heading', type: 'text', default: 'Shop the range', hint: 'Above the featured products. Choose which products appear with "Featured" in Admin → Products.' },
      { name: 'range_link_label', label: '"View all" link', type: 'text', default: 'View all' },
      { name: 'video', label: 'Video', type: 'video', default: '/product/bg-video.mp4' },
      { name: 'video_poster', label: 'Picture shown while the video loads', type: 'image', default: '/product/bg-video-poster.jpg' },
      {
        name: 'features', label: 'Highlights over the video', type: 'list', itemLabel: 'highlight',
        fields: [{ name: 'label', label: 'Small label', type: 'text' }, { name: 'title', label: 'Title', type: 'text' }, { name: 'text', label: 'Text', type: 'textarea' }],
        default: item(['label', 'title', 'text'], [
          ['PREMIUM FORMULA', 'pH-Balanced Protection', 'Our advanced pH-balanced formula is gentle on all paint types while delivering professional-grade cleaning power. Safe for ceramic coatings and wax finishes.'],
          ['ECO-FRIENDLY', 'Biodegradable & Sustainable', 'Made with plant-based ingredients and eco-friendly surfactants that break down naturally. Our concentrated formula means less plastic waste.'],
          ['RICH FOAM', 'Thick Luxurious Lather', 'Creates a thick, rich foam that clings to surfaces, lifting dirt and grime without scratching. Works with foam cannons or traditional washing.'],
        ]),
      },
      { name: 'steps_label', label: 'Steps: small label', type: 'text', default: 'The ritual' },
      { name: 'steps_title', label: 'Steps: heading', type: 'text', default: 'Four steps to showroom shine.' },
      {
        name: 'steps', label: 'Steps', type: 'list', itemLabel: 'step', hint: 'Numbered 01, 02… in the order shown.',
        fields: [{ name: 'title', label: 'Title', type: 'text' }, { name: 'text', label: 'Text', type: 'textarea' }],
        default: item(['title', 'text'], [
          ['Rinse', 'Rinse your vehicle thoroughly with water to remove loose dirt and debris.'],
          ['Mix', 'Add 1-2 oz of EcoGloss to a bucket of water or foam cannon. Mix well.'],
          ['Wash', 'Apply foam and gently wash using a microfiber mitt. Work from top to bottom.'],
          ['Rinse & Dry', 'Rinse thoroughly and dry with a clean microfiber towel for a streak-free shine.'],
        ]),
      },
    ],
  },
  {
    key: 'faq', title: 'FAQ headings', hint: 'The headings around the questions. The questions and answers themselves are in Admin → FAQs.',
    fields: [
      { name: 'title', label: 'Heading', type: 'text', default: 'FAQs' },
      { name: 'view_all', label: '"View all" link', type: 'text', default: 'View all' },
      { name: 'page_label', label: 'FAQ page: small label', type: 'text', default: 'Support' },
      { name: 'page_title', label: 'FAQ page: heading', type: 'text', default: 'Frequently asked questions' },
    ],
  },
  {
    key: 'about', title: 'About page',
    fields: [
      { name: 'label', label: 'Small label', type: 'text', default: 'About' },
      { name: 'title', label: 'Heading', type: 'text', default: 'About EcoGloss' },
      { name: 'intro', label: 'Introduction', type: 'textarea', rows: 6, hint: 'Leave an empty line between paragraphs.', default: 'EcoGloss makes premium car-care products that bring back showroom shine without harming the planet.\n\nWe started with a simple idea: a professional-grade wash shouldn\'t cost the environment. So every formula is pH-balanced, plant-based and biodegradable, and concentrated so each bottle goes further.' },
      { name: 'button_label', label: 'Main button', type: 'text', default: 'Shop products' },
      { name: 'button_link', label: 'Main button goes to', type: 'text', default: '/products' },
      { name: 'second_label', label: 'Second button', type: 'text', default: 'Contact us' },
      { name: 'second_link', label: 'Second button goes to', type: 'text', default: '/contact' },
      { name: 'image', label: 'Picture', type: 'image', default: '/product/bg-video-poster.jpg' },
      { name: 'image_alt', label: 'Picture description', type: 'text', default: 'A car covered in EcoGloss foam being washed with a foam cannon', hint: 'Read out by screen readers.' },
      { name: 'formula_label', label: 'Formula: small label', type: 'text', default: 'The formula' },
      { name: 'formula_title', label: 'Formula: heading', type: 'text', default: 'What goes into every bottle' },
      {
        name: 'formula', label: 'Formula points', type: 'list', itemLabel: 'point',
        fields: [{ name: 'icon', label: 'Icon', type: 'select', options: ICONS }, { name: 'title', label: 'Title', type: 'text' }, { name: 'text', label: 'Text', type: 'textarea' }],
        default: item(['icon', 'title', 'text'], [
          ['shield', 'pH-balanced', 'Gentle on every paint type, and safe for ceramic coatings, wax and clear coat. It cleans the car without stripping its protection.'],
          ['leaf', 'Plant-based', 'Made with plant-based, biodegradable surfactants that break down naturally after they leave your driveway.'],
          ['drop', 'Concentrated', 'A little goes a long way, so every bottle gives you more washes and less plastic to throw away.'],
          ['foam', 'Thick, rich foam', 'Clings to the car and lifts dirt and grime away without scratching. Use it with a foam cannon, a wash mitt or a simple bucket.'],
        ]),
      },
      { name: 'for_label', label: 'Who it\'s for: small label', type: 'text', default: 'Who it\'s for' },
      { name: 'for_title', label: 'Who it\'s for: heading', type: 'text', default: 'Made for every kind of wash' },
      {
        name: 'for', label: 'Who it\'s for', type: 'list', itemLabel: 'card',
        fields: [{ name: 'title', label: 'Title', type: 'text' }, { name: 'text', label: 'Text', type: 'textarea' }],
        default: item(['title', 'text'], [
          ['At home', 'Weekend washes on the driveway with a bucket and mitt. Easy to use, and safe on the car you care about.'],
          ['Enthusiasts', 'Foam cannon fans and anyone who looks after a coated or waxed car. Thick foam and a finish you can see.'],
          ['Detailers & car washes', 'Professional results for studios, car washes and fleets, with larger packs and volume pricing on request.'],
        ]),
      },
      { name: 'steps_label', label: 'How to use: small label', type: 'text', default: 'How to use it' },
      { name: 'steps_title', label: 'How to use: heading', type: 'text', default: 'A showroom finish in four steps' },
      { name: 'steps_link_label', label: 'How to use: link', type: 'text', default: 'Read the full guide' },
      { name: 'steps_link', label: 'How to use: link goes to', type: 'text', default: '/getting-started' },
      {
        name: 'steps', label: 'How to use: steps', type: 'list', itemLabel: 'step',
        fields: [{ name: 'title', label: 'Title', type: 'text' }, { name: 'text', label: 'Text', type: 'textarea' }],
        default: item(['title', 'text'], [['Rinse', 'Rinse off loose dirt and dust.'], ['Mix', 'Add EcoGloss to a bucket of water or a foam cannon.'], ['Wash', 'Foam up and wash from the top down with a microfibre mitt.'], ['Dry', 'Rinse again and dry with a clean microfibre towel.']]),
      },
      { name: 'range_label', label: 'Products: small label', type: 'text', default: 'The range' },
      { name: 'range_title', label: 'Products: heading', type: 'text', default: 'Find your EcoGloss' },
      { name: 'range_link_label', label: 'Products: "View all" link', type: 'text', default: 'View all' },
      {
        name: 'promises', label: 'Shopping with us', type: 'list', itemLabel: 'point',
        fields: [{ name: 'icon', label: 'Icon', type: 'select', options: ICONS }, { name: 'title', label: 'Title', type: 'text' }, { name: 'text', label: 'Text', type: 'textarea', tokens: true }],
        default: item(['icon', 'title', 'text'], [
          ['lock', 'Secure payment', 'Pay online by UPI, card, net banking or wallet, or choose cash on delivery.'],
          ['truck', 'Delivered across India', 'We check your PIN code at checkout. Shipping is a flat {fee} per order. {free_shipping}'],
          ['back', 'Easy returns', 'Unopened products can be returned within 30 days of delivery for a full refund.'],
          ['chat', 'Real help', 'Questions about a product or an order? A real person replies within one business day.'],
        ]),
      },
    ],
  },
  {
    key: 'contact', title: 'Contact page', hint: 'The email, phone and hours shown here come from Admin → Settings.',
    fields: [
      { name: 'label', label: 'Small label', type: 'text', default: 'Contact' },
      { name: 'title', label: 'Heading', type: 'text', default: 'Let\'s talk' },
      { name: 'title_accent', label: 'Heading: coloured word at the end', type: 'text', default: 'shine' },
      { name: 'intro', label: 'Introduction', type: 'textarea', default: 'Questions about a product, an order or working together? Send us a note and a real person will reply within one business day.' },
      { name: 'panel_title', label: 'Dark panel: heading', type: 'text', default: 'We\'d love to hear from you.' },
      { name: 'reply_note', label: 'Dark panel: reply note', type: 'text', default: 'Typically replies within 1 business day' },
      { name: 'topics_label', label: 'Form: topic question', type: 'text', default: 'What\'s it about?' },
      { name: 'topics', label: 'Form: topics', type: 'list', itemLabel: 'topic', fields: [{ name: 'text', label: 'Topic', type: 'text' }], default: item(['text'], [['Order help'], ['Product advice'], ['Wholesale'], ['Something else']]) },
      { name: 'name_label', label: 'Form: name box', type: 'text', default: 'Your name' },
      { name: 'email_label', label: 'Form: email box', type: 'text', default: 'Email address' },
      { name: 'message_label', label: 'Form: message box', type: 'text', default: 'How can we help?' },
      { name: 'privacy_note', label: 'Form: note beside the button', type: 'rich', inline: true, default: 'By sending, you agree to our [privacy policy](/privacy).' },
      { name: 'button_label', label: 'Form: button', type: 'text', default: 'Send message' },
      { name: 'sent_title', label: 'After sending: heading', type: 'text', default: 'Message sent.' },
      { name: 'sent_text', label: 'After sending: text', type: 'text', default: 'Thanks — we\'ll get back to you about "{topic}" very soon.', hint: '{topic} is replaced by the topic the visitor chose.' },
      { name: 'help_label', label: 'Quick answers: heading', type: 'text', default: 'Looking for a quick answer?' },
      {
        name: 'help', label: 'Quick answers', type: 'list', itemLabel: 'card',
        fields: [{ name: 'title', label: 'Title', type: 'text' }, { name: 'text', label: 'Text', type: 'text' }, { name: 'link', label: 'Goes to', type: 'text' }],
        default: item(['title', 'text', 'link'], [
          ['Getting started', 'How much to use and how to wash.', '/getting-started'],
          ['Shipping & returns', 'Delivery times, costs and our 30-day returns.', '/shipping'],
          ['FAQs', 'Quick answers to common questions.', '/faq'],
        ]),
      },
    ],
  },
  {
    key: 'shipping', title: 'Shipping & returns page', hint: 'The shipping charge and free-shipping range come from Admin → Settings: type {fee} or {free_shipping} to show them.',
    fields: [
      { name: 'label', label: 'Small label', type: 'text', default: 'Support' },
      { name: 'title', label: 'Heading', type: 'text', default: 'Shipping & returns' },
      { name: 'intro', label: 'Introduction', type: 'textarea', default: 'Everything you need to know about getting your EcoGloss order, and what to do if something isn\'t right.' },
      {
        name: 'summary', label: 'Summary boxes', type: 'list', itemLabel: 'box',
        fields: [{ name: 'title', label: 'Title', type: 'text' }, { name: 'text', label: 'Text', type: 'text', tokens: true }],
        default: item(['title', 'text'], [['Shipping', 'A flat {fee} per order. {free_shipping}'], ['Delivery', 'Usually 3 to 7 business days'], ['Returns', 'Within 30 days, unopened'], ['Refunds', 'To your original payment method']]),
      },
      { name: 'contents_label', label: '"On this page" heading', type: 'text', default: 'On this page' },
      {
        name: 'sections', label: 'Sections', type: 'list', itemLabel: 'section',
        fields: [{ name: 'title', label: 'Heading', type: 'text' }, { name: 'body', label: 'Text', type: 'rich', rows: 10 }],
        default: item(['title', 'body'], [
          ['Shipping', `- We deliver across India. Enter your PIN code at checkout and we'll confirm straight away whether we deliver there.
- Shipping is a flat **{fee}** per order. **{free_shipping}**
- Orders are packed and dispatched within 1 to 2 business days. Orders placed on weekends or public holidays are dispatched on the next business day.
- Most orders arrive within 3 to 7 business days of dispatch. Remote areas can take a few days longer.
- You can pay online by UPI, card, net banking or wallet, or choose cash on delivery.
- To see where your order is, sign in and open it under [My account](/account). Its status changes to Shipped when it leaves us and Delivered when it arrives.`],
          ['Returns', `Not happy with your order? You can return unopened products within **30 days of delivery** for a full refund.

### What can be returned
- Products that are unopened, unused and still sealed, in their original packaging.
- Returns must be requested within 30 days of the delivery date.

### What can't be returned
- Opened or used products. Car-care liquids can't be resold once the seal is broken, for safety and quality reasons.
- Products damaged by misuse after delivery.

### How to return an item
1. [Contact us](/contact) with your order number and the items you'd like to return.
1. We'll confirm the return and send you the return address and instructions.
1. Pack the items securely, in their original packaging, and send them back.
1. Once the items reach us and pass a check, we'll process your refund.

Return shipping is paid by you, unless the item arrived damaged, leaking or wrong.`],
          ['Damaged or wrong items', `Liquids can occasionally be damaged in transit. If your order arrives damaged, leaking or with the wrong items, we'll put it right at no cost to you.

- Contact us within **48 hours of delivery** with your order number.
- Include photos of the product and the packaging, so we can sort it out quickly.
- We'll send a replacement, or a full refund if you prefer. You won't need to pay any return shipping.`],
          ['Refunds', `- Refunds are processed within 5 to 7 business days of the returned items reaching us and passing a check.
- Online payments are refunded to the same UPI, card, bank account or wallet you paid with. Your bank may take a few more days to show it.
- Cash on delivery orders are refunded by bank transfer or UPI. We'll ask for your details when we confirm the return.
- Shipping charges are refunded if the item arrived damaged, leaking or wrong.`],
          ['Cancellations', `- You can cancel your order at any time before it is shipped. Contact us as soon as possible with your order number.
- If you paid online, the full amount is refunded to your original payment method.
- Once an order has shipped, it can't be cancelled, but you can return it after delivery as described above.`],
        ]),
      },
      { name: 'help_title', label: 'Help box: heading', type: 'text', default: 'Need help with an order?' },
      { name: 'help_text', label: 'Help box: text', type: 'text', tokens: true, default: 'Our team is here {hours}. Have your order number ready.' },
      { name: 'help_button', label: 'Help box: button', type: 'text', default: 'Contact us' },
    ],
  },
  {
    key: 'pages', title: 'Other pages', hint: 'Simple text pages such as Terms, Privacy and Careers. Add a page here, then link to it from the footer or the menu.',
    fields: [
      {
        name: 'pages', label: 'Pages', type: 'list', itemLabel: 'page', titleField: 'title',
        fields: [
          { name: 'path', label: 'Address', type: 'text', hint: 'Starts with /, for example /careers' },
          { name: 'label', label: 'Small label', type: 'text' },
          { name: 'title', label: 'Heading', type: 'text' },
          { name: 'body', label: 'Text', type: 'rich', rows: 8 },
          { name: 'button_label', label: 'Button', type: 'text', hint: 'Leave empty for no button.' },
          { name: 'button_link', label: 'Button goes to', type: 'text' },
          { name: 'show_faq', label: 'Show the FAQs below', type: 'toggle' },
        ],
        default: [
          ['/our-story', 'Company', 'Our story', 'EcoGloss began with a simple idea: professional-grade results should not cost the environment.\n\nWe pair carefully chosen plant-based surfactants with advanced foaming technology to give detailers and enthusiasts the wash they want.'],
          ['/press', 'Company', 'Press & news', 'For media enquiries please contact our team and we will be happy to share product information and imagery.'],
          ['/careers', 'Resources', 'Careers', 'We are always interested in meeting people who care about great products and a cleaner planet. Send us a note via the contact page.'],
          ['/getting-started', 'Resources', 'Getting started', 'Rinse your vehicle, add about 30 ml of EcoGloss to a 10 L bucket, wash top to bottom, then rinse and dry with a microfibre towel.'],
          ['/business', 'Resources', 'For business', 'Detailers, car washes and fleets: ask about professional-size packs and volume pricing.'],
          ['/wholesale', 'Resources', 'Wholesale', 'Retail with EcoGloss. Get in touch for wholesale terms and trade pricing.'],
          ['/distributors', 'Resources', 'Become a distributor', 'Interested in distributing EcoGloss in your region? Tell us about your business via the contact page.'],
          ['/support', 'Support', 'How can we help?', 'Find quick answers below, or contact the team and we will get back to you within one business day.', true],
          ['/safety', 'Support', 'Safety information', 'Keep out of reach of children. Avoid contact with eyes; if contact occurs, rinse thoroughly with water. Do not ingest. Store in a cool, dry place.'],
          ['/terms', 'Legal', 'Terms & conditions', 'Full legal text to be supplied by the business before launch.'],
          ['/privacy', 'Legal', 'Privacy policy', 'We collect only the information needed to process your orders and operate your account. Full policy text to be supplied by the business before launch.'],
          ['/accessibility', 'Legal', 'Accessibility', 'We aim to make EcoGloss usable by everyone. If you have difficulty using any part of the site, please contact us.'],
          ['/warranty', 'Legal', 'Warranty information', 'If a product arrives damaged or faulty, contact us within 30 days and we will replace it or refund you.'],
        ].map(([path, label, title, body, show_faq = false]) => ({ path, label, title, body, button_label: 'Shop products', button_link: '/products', show_faq })),
      },
    ],
  },
  {
    key: 'footer', title: 'Footer', hint: 'The email and phone shown in the footer come from Admin → Settings.',
    fields: [
      { name: 'tagline', label: 'Text under the logo', type: 'textarea', default: 'Premium, pH-balanced, eco-friendly car care. Bring back that showroom glow with every wash.' },
      { name: 'show_featured', label: 'Show a featured product card', type: 'toggle', default: true },
      {
        name: 'columns', label: 'Link columns', type: 'list', itemLabel: 'column', titleField: 'title',
        fields: [{ name: 'title', label: 'Column heading', type: 'text' }, { name: 'links', label: 'Links', type: 'list', itemLabel: 'link', fields: LINK }],
        default: [
          ['Company', [['Products', '/products'], ['Our Story', '/our-story'], ['About Us', '/about']]],
          ['Resources', [['Getting Started', '/getting-started'], ['For Business', '/business'], ['Wholesale', '/wholesale'], ['Become a Distributor', '/distributors']]],
          ['Support', [['FAQs', '/faq'], ['Shipping & Returns', '/shipping'], ['Contact Us', '/contact']]],
          ['Disclaimers', [['Terms & Conditions', '/terms'], ['Privacy Policy', '/privacy'], ['Accessibility', '/accessibility'], ['Warranty Information', '/warranty']]],
        ].map(([title, links]) => ({ title, links: item(['label', 'to'], links) })),
      },
      { name: 'email_label', label: '"Email" heading', type: 'text', default: 'Email' },
      { name: 'phone_label', label: '"Phone" heading', type: 'text', default: 'Phone' },
      { name: 'wordmark', label: 'Large word at the bottom', type: 'text', default: 'ECOGLOSS', hint: 'Leave empty to hide it.' },
      { name: 'copyright', label: 'Copyright line', type: 'text', tokens: true, default: '© {year} EcoGloss. All rights reserved.' },
      { name: 'legal_links', label: 'Links beside the copyright', type: 'list', itemLabel: 'link', fields: LINK, default: item(['label', 'to'], [['Privacy Policy', '/privacy'], ['Terms of Use', '/terms']]) },
    ],
  },
  {
    key: 'signin', title: 'Sign-in window', hint: 'The sign-in and sign-up window, and the account page for visitors who aren\'t signed in.',
    fields: [
      { name: 'login_title', label: 'Sign in: heading', type: 'text', default: 'Sign in' },
      { name: 'login_side', label: 'Sign in: green panel', type: 'text', default: 'Bring back that showroom glow.' },
      { name: 'login_note', label: 'Sign in: green panel note', type: 'text', default: 'Sign in to see your orders and check out faster.' },
      { name: 'register_title', label: 'Sign up: heading', type: 'text', default: 'Create your account' },
      { name: 'register_side', label: 'Sign up: green panel', type: 'text', default: 'Join EcoGloss.' },
      { name: 'register_note', label: 'Sign up: green panel note', type: 'text', default: 'Keep all your orders in one place and check out faster.' },
      { name: 'code_title', label: 'Mobile code: heading', type: 'text', default: 'Verify your number' },
      { name: 'code_side', label: 'Mobile code: green panel', type: 'text', default: 'One last step.' },
      { name: 'code_note', label: 'Mobile code: green panel note', type: 'text', default: 'We check every mobile number, to keep accounts safe.' },
    ],
  },
  {
    key: 'shop', title: 'Shop pages', hint: 'Product names, photos, prices and descriptions are in Admin → Products.',
    fields: [
      { name: 'products_label', label: 'Products page: small label', type: 'text', default: 'Shop' },
      { name: 'products_title', label: 'Products page: heading', type: 'text', default: 'Products' },
      { name: 'no_results', label: 'Products page: when a search finds nothing', type: 'text', default: 'No products match your search.' },
      { name: 'add_to_cart', label: 'Product page: add button', type: 'text', default: 'Add to cart' },
      { name: 'sold_out', label: 'Product page: when out of stock', type: 'text', default: 'Currently sold out' },
      { name: 'features_label', label: 'Product page: features heading', type: 'text', default: 'Why you\'ll love it' },
      { name: 'reviews_title', label: 'Product page: reviews heading', type: 'text', default: 'Customer reviews' },
      { name: 'not_found', label: 'Missing page: message', type: 'text', default: 'Page not found.' },
      { name: 'not_found_button', label: 'Missing page: button', type: 'text', default: 'Back to home' },
    ],
  },
]

export const SECTION = Object.fromEntries(SECTIONS.map((s) => [s.key, s]))

const blank = (f) => ('default' in f ? f.default : f.type === 'list' ? [] : f.type === 'toggle' ? false : f.type === 'select' ? f.options[0][0] : '')

/** One list item with every field filled in: what was saved, else the field's empty value. */
export function fillItem(fields, saved = {}, base = {}) {
  return Object.fromEntries(fields.map((f) => {
    const v = saved?.[f.name] !== undefined ? saved[f.name] : base[f.name] !== undefined ? base[f.name] : blank(f)
    return [f.name, f.type === 'list' && Array.isArray(v) ? v.map((x) => fillItem(f.fields, x)) : v]
  }))
}

/** A section as the site shows it: what the admin saved, with built-in content for anything not saved. */
export function resolve(key, saved = {}) {
  const out = {}
  for (const f of SECTION[key].fields) {
    const v = saved?.[f.name]
    if (f.type !== 'list') out[f.name] = v !== undefined && v !== null ? v : blank(f)
    else if (f.fixed) out[f.name] = f.default.map((d, i) => fillItem(f.fields, Array.isArray(v) ? v[i] : undefined, d))
    else out[f.name] = (Array.isArray(v) ? v : blank(f)).map((x) => fillItem(f.fields, x))
  }
  return out
}

export const defaults = (key) => resolve(key, {})
