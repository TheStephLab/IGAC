/**
 * Referral catalogue — the single source of truth for the site.
 *
 * To add a service, append an object with the same shape. The build validates every
 * field (see src/lib/validate.js) and generates a dedicated, SEO-optimised page at /<slug>/,
 * a homepage card, sitemap entry, structured data and a social share image.
 *
 * Offers change often: keep `lastChecked` honest and prefer "shown at sign-up" wording
 * over hard numbers unless the provider publishes them.
 *
 * @typedef {{ headline: string, detail: string }} Reward
 * @typedef {{ q: string, a: string }} Faq
 * @typedef {{
 *   slug: string, name: string, category: string, tagline: string,
 *   summary: string, about: string, url: string, website: string, code?: string,
 *   brandColor: string, youGet: Reward, iGet: Reward, steps: string[], terms: string[],
 *   faqs: Faq[], lastChecked: string, keywords?: string[], titleHook?: string, seoTitle?: string, seoDescription?: string,
 * }} Referral
 *
 * `titleHook` is a short (≲25 chars) version of `youGet.headline` for the page title, used when the
 * headline would push the title past ~60 characters. `seoTitle`/`seoDescription` override everything.
 */

/** @type {Referral[]} */
export const referrals = [
  {
    slug: 'butternut-box',
    name: 'Butternut Box',
    category: 'Pets',
    tagline: 'Discount on your first box of fresh dog food',
    summary:
      'Fresh, gently cooked dog food made with human-quality ingredients, portioned for your dog and delivered to your door.',
    about:
      'Butternut Box makes fresh dog food from real meat, fish and vegetables, gently steam-cooked rather than ultra-processed. Each plan is tailored to your dog’s breed, age, weight and activity level, and meals arrive frozen in pre-portioned pouches. Butternut Box is a certified B Corp and donates a meal to a dog in need for every new customer who signs up through a referral.',
    url: 'https://butternutbox.com/Stephan22',
    website: 'https://butternutbox.com',
    code: 'Stephan22',
    brandColor: '#ffd54d',
    youGet: {
      headline: 'Discount on your first box',
      detail:
        'Sign up through my link (or enter code Stephan22 in the discount code box at checkout) and a discount is applied to your first box automatically. The exact discount is shown at checkout and changes from time to time.',
    },
    iGet: {
      headline: 'Discount on my next box',
      detail:
        'Once your first box is ordered, I get a discount on my next box. Butternut Box also donates a meal to a dog in need for every new sign-up.',
    },
    steps: [
      'Open my Butternut Box referral link.',
      'Tell Butternut about your dog — breed, age, weight and activity — to get a tailored plan.',
      'At checkout, check your discount has been applied (or enter Stephan22 in the discount code box).',
      'Order your first box and choose a delivery date.',
    ],
    terms: [
      'For new Butternut Box customers only.',
      'The discount amount is set by Butternut Box and may vary over time — the current offer is shown at checkout.',
      'It is a flexible subscription: you can change, pause or cancel deliveries from your account.',
    ],
    faqs: [
      {
        q: 'What is the Butternut Box referral code?',
        a: 'My Butternut Box referral code is Stephan22. You can use my referral link to apply it automatically, or type it into the discount code box at checkout.',
      },
      {
        q: 'How much discount do I get with a Butternut Box referral code?',
        a: 'Referral codes give a discount on your first box. Butternut Box changes the amount from time to time, and the exact discount is shown at checkout before you pay.',
      },
      {
        q: 'Can existing customers use a Butternut Box referral code?',
        a: 'No — referral discounts are for new customers placing their first order. Existing customers get their own code to share instead.',
      },
      {
        q: 'Does Butternut Box donate meals for referrals?',
        a: 'Yes. Butternut Box donates a meal to a dog in need for every new customer who signs up.',
      },
    ],
    keywords: ['Butternut Box referral code', 'Butternut Box discount code', 'Butternut Box first box discount', 'fresh dog food UK'],
    lastChecked: '2026-12-23',
  },
  {
    slug: 'gousto',
    name: 'Gousto',
    category: 'Food & recipe boxes',
    tagline: 'Big discount on your first box, plus money off for 2 months',
    summary:
      'Recipe boxes with pre-measured ingredients and simple step-by-step recipes delivered to your door — plus ready-to-heat meals for busy nights.',
    about:
      'Gousto is a UK recipe box service with a large weekly menu, including quick 20-minute meals, healthy options, family favourites and its Heat & Eat ready meals. Ingredients arrive pre-measured to reduce food waste, you choose how many recipes and portions you want each week, and you can skip a week or cancel for free at any time.',
    url: 'https://www.gousto.co.uk/raf/?promo_code=STEPH45479462',
    website: 'https://www.gousto.co.uk',
    code: 'STEPH45479462',
    brandColor: '#e4002b',
    titleHook: 'Big Discount + 2 Months Off',
    youGet: {
      headline: 'Big discount on your first box + money off for 2 months',
      detail:
        'My referral link unlocks a large percentage off your first box, plus further discounts on your boxes for your first two months. The exact percentages are shown on the page before you sign up.',
    },
    iGet: {
      headline: 'Gousto credit (around £20)',
      detail:
        'Once your first box is ordered, I receive Gousto credit — currently around £20 per friend. It can only be spent on Gousto boxes and expires after three months.',
    },
    steps: [
      'Open my Gousto referral link — the discount is applied automatically (or enter code STEPH45479462 at checkout).',
      'Pick your box size and how many recipes you want each week.',
      'Choose your recipes from the weekly menu and select a delivery day.',
      'Check the discount is showing, then place your first order.',
    ],
    terms: [
      'For new customers who have never placed or paid for a Gousto order.',
      'Your box must be delivered to a different address from the person who referred you.',
      'The discount does not apply to delivery fees or premium/surcharge items.',
      'It is a flexible subscription: skip a week or cancel for free at any time.',
    ],
    faqs: [
      {
        q: 'What is the Gousto referral code?',
        a: 'My Gousto referral code is STEPH45479462. Using my referral link applies it automatically, or you can enter it at checkout.',
      },
      {
        q: 'How much is the Gousto referral discount?',
        a: 'Referral links give a large discount on your first box plus smaller discounts on your boxes for the first two months. Gousto changes the exact percentages from time to time, and the current offer is always shown before you pay.',
      },
      {
        q: 'Can I cancel Gousto after my first box?',
        a: 'Yes. Gousto is a flexible subscription — you can skip weeks or cancel for free, as long as you do it before the cut-off for your next delivery.',
      },
      {
        q: 'Can existing Gousto customers use a referral code?',
        a: 'No. The referral discount is only for people who have never placed a Gousto order before.',
      },
    ],
    keywords: ['Gousto referral code', 'Gousto discount code', 'Gousto first box discount', 'Gousto refer a friend'],
    lastChecked: '2026-12-23',
  },
  {
    slug: 'vinted',
    name: 'Vinted',
    category: 'Fashion & second-hand',
    tagline: 'Up to £15 in vouchers for selling your first items',
    summary:
      'A second-hand marketplace for clothes, shoes, accessories, homeware and more. Sellers pay no selling fees, and buyers are covered by Buyer Protection.',
    about:
      'Vinted is an online marketplace for buying and selling pre-loved items, from clothing and shoes to electronics, books and homeware. Listing is free and sellers keep everything they earn, while buyers pay a small Buyer Protection fee plus postage. It is one of the easiest ways to declutter, make some money and shop more sustainably.',
    url: 'https://www.vinted.co.uk/invite/stephan.pieri/r6HPRV7C7JMEK12mnq493mxij30j24gzc',
    website: 'https://www.vinted.co.uk',
    brandColor: '#007782',
    youGet: {
      headline: 'Up to £15 in Vinted vouchers',
      detail:
        'You get a £5 voucher when you list 3 items within 7 days of registering, plus two more £5 vouchers (£10) when you make your first sale using Buy now within 30 days.',
    },
    iGet: {
      headline: 'The same — up to £15 in vouchers',
      detail: 'I earn exactly the same vouchers as you, at the same milestones.',
    },
    steps: [
      'Open my Vinted invite link in a web browser (not inside the Vinted app).',
      'Register a new Vinted account from that page.',
      'List at least 3 items within 7 days to unlock your first £5 voucher.',
      'Sell an item via Buy now within 30 days to unlock two more £5 vouchers.',
    ],
    terms: [
      'You must register in a web browser using the invite link for the referral to count.',
      'Your qualifying sale must be to another member (not the person who invited you) using the Buy now button.',
      'One voucher can be used per order, on items totalling £15 or more (excluding Buyer Protection and postage).',
      'Vouchers expire after 90 days.',
    ],
    faqs: [
      {
        q: 'How does the Vinted invite link work?',
        a: 'Register for Vinted in a web browser using my invite link. You then earn vouchers when you list your first 3 items within 7 days and when you make your first sale within 30 days.',
      },
      {
        q: 'How much can I get from a Vinted referral?',
        a: 'Up to £15 in Vinted vouchers: £5 for listing 3 items in your first week and £10 (two £5 vouchers) for your first sale in your first month.',
      },
      {
        q: 'Is there a Vinted referral code?',
        a: 'No code is needed. Vinted tracks referrals through the invite link, so open it in your browser and register from there.',
      },
      {
        q: 'How do I use Vinted vouchers?',
        a: 'One voucher is applied automatically at checkout when you buy an item or bundle worth £15 or more using Buy now. Vouchers last 90 days.',
      },
    ],
    keywords: ['Vinted invite link', 'Vinted referral', 'Vinted voucher', 'Vinted £15 voucher'],
    lastChecked: '2026-12-23',
  },
  {
    slug: 'monzo',
    name: 'Monzo',
    category: 'Banking',
    tagline: 'A cash bonus for both of us when you open an account',
    summary:
      'A UK digital bank with a free current account, instant spending notifications, savings Pots and built-in budgeting tools. Eligible deposits are FSCS protected.',
    about:
      'Monzo is a UK-licensed bank that runs entirely from an app. A personal current account is free to open and includes a contactless debit card, real-time notifications, Pots for setting money aside, bill splitting and spending insights. Paid plans add extras such as higher interest and travel insurance, but you do not need one to get the referral reward.',
    url: 'https://join.monzo.com/c/016y5944',
    website: 'https://monzo.com',
    brandColor: '#ff4f40',
    youGet: {
      headline: 'A cash bonus — up to £20',
      detail:
        'Open a Monzo account through my invite link and complete the steps shown in the app to receive a cash reward. Monzo picks the amount at random (most often £5, sometimes more) and we both get the same amount.',
    },
    iGet: {
      headline: 'The same cash bonus as you',
      detail: 'When your account is set up and you meet the conditions, I receive exactly the same randomly selected reward that you do.',
    },
    steps: [
      'Open my Monzo invite link on your phone.',
      'Download the Monzo app and sign up using the same details.',
      'Verify your identity and complete any reward conditions shown in the app.',
      'Your cash reward is paid straight into your new Monzo account.',
    ],
    terms: [
      'For people new to Monzo who are 18+ and live in the UK.',
      'You must sign up through the invite link for the referral to be tracked.',
      'The reward amount is set by Monzo, is randomly selected and can change or be withdrawn at any time — check the invite page for the current offer.',
    ],
    faqs: [
      {
        q: 'How do I get the Monzo referral bonus?',
        a: 'Sign up for a personal Monzo account using my invite link, then complete the steps shown in the app. Once you qualify, the cash reward is paid into your account.',
      },
      {
        q: 'How much is the Monzo referral bonus?',
        a: 'It is a randomly selected amount — most people get £5, with a smaller chance of £10 or £20. Both you and the person who invited you get the same amount. Monzo can change the offer at any time.',
      },
      {
        q: 'Is there a Monzo referral code?',
        a: 'No code is needed. Monzo tracks referrals through the invite link, so just open the link before you sign up.',
      },
      {
        q: 'Is my money safe with Monzo?',
        a: 'Monzo is a fully licensed UK bank, so eligible deposits are protected by the Financial Services Compensation Scheme (FSCS).',
      },
    ],
    keywords: ['Monzo referral', 'Monzo referral bonus', 'Monzo invite link', 'Monzo sign up bonus'],
    lastChecked: '2026-12-23',
  },
  {
    slug: 'octopus-energy',
    name: 'Octopus Energy',
    category: 'Energy',
    tagline: '£50 credit when you switch your home energy',
    summary:
      'A UK energy supplier known for award-winning customer service, renewable electricity and smart tariffs for EVs, heat pumps and batteries.',
    about:
      'Octopus Energy supplies gas and electricity to homes and businesses across Great Britain. Alongside standard fixed and variable tariffs, it offers smart tariffs such as Agile, Go and Intelligent Octopus that reward using power when it is cheapest and greenest. Switching is handled online and usually completes in a few working days with no interruption to your supply.',
    url: 'https://share.octopus.energy/dusky-lemur-13',
    website: 'https://octopus.energy',
    code: 'dusky-lemur-13',
    brandColor: '#f050f8',
    youGet: {
      headline: '£50 account credit',
      detail:
        'Switch your home to Octopus through my link and £50 of credit is added to your energy account once your switch completes and your first Direct Debit has been taken. Business switches get £75.',
    },
    iGet: {
      headline: '£50 account credit',
      detail: 'I get the same £50 credit on my energy account (£75 if you switch a business).',
    },
    steps: [
      'Open my Octopus Energy referral link — the £50 credit is attached automatically.',
      'Get a quote with your postcode and choose a tariff.',
      'Complete the sign-up online and set up your monthly Direct Debit.',
      'Your £50 credit lands roughly four weeks later, once your switch is complete.',
    ],
    terms: [
      'For new Octopus Energy customers who sign up online via a referral link.',
      'Not available if you have been an Octopus customer in the last 12 months or have already received a switching or referral offer.',
      'One switching offer per household.',
      'Credit is applied after your supply starts and your first Direct Debit is collected. Prepayment switches are processed manually and can take longer.',
    ],
    faqs: [
      {
        q: 'What is the Octopus Energy referral code?',
        a: 'My Octopus Energy referral code is dusky-lemur-13. The easiest way to use it is to sign up through my referral link, which applies it automatically.',
      },
      {
        q: 'How much is the Octopus Energy referral bonus?',
        a: 'New home customers get £50 of account credit and so does the person who referred them. For business switches it is £75 each.',
      },
      {
        q: 'When will I receive the £50 Octopus credit?',
        a: 'Once your switch has completed and your first monthly Direct Debit has been taken — typically around four weeks after signing up.',
      },
      {
        q: 'Can existing Octopus customers use a referral code?',
        a: 'Generally no — the reward is for new customers. If you have been with Octopus in the last 12 months or already received a referral or switching offer, you will not be eligible.',
      },
    ],
    keywords: ['Octopus Energy referral code', 'Octopus Energy £50 credit', 'Octopus Energy referral link', 'switch energy supplier UK'],
    lastChecked: '2026-12-23',
  },
  {
    slug: 'motorway',
    name: 'Motorway',
    category: 'Cars',
    tagline: 'A £50 Amazon gift card when you sell your car',
    summary:
      'Sell your car online for free: get an instant valuation, and verified dealers from across the UK compete to buy it in a daily online sale — then collect it from your door.',
    about:
      'Motorway is a UK online car-selling platform. Enter your registration and mileage for a free valuation, then build your car’s profile with photos in the app. Your car is entered into Motorway’s daily online sale, where a nationwide network of verified dealers bid on it. If you accept the highest offer, the dealer pays you and collects the car for free. It is free for sellers and there is no obligation to accept an offer.',
    url: 'https://motorway.mention-me.com/m/nsmc/ny5psscn-stephan-pieri',
    website: 'https://motorway.co.uk',
    brandColor: '#ffd600',
    youGet: {
      headline: '£50 Amazon.co.uk gift card',
      detail:
        'Start selling through my link and, once your car is sold in Motorway’s daily sale and collected by the dealer, you get a £50 Amazon.co.uk Gift Card by email — usually within 7 days.',
    },
    iGet: {
      headline: '£50 Amazon.co.uk gift card',
      detail: 'I get the same £50 Amazon.co.uk Gift Card once your sale completes and your car has been collected.',
    },
    steps: [
      'Open my Motorway referral link before you start selling — it can’t be applied afterwards.',
      'Enter your registration and mileage to get a free valuation.',
      'Complete your car’s profile with photos in the Motorway app so it can go into the daily sale.',
      'Accept an offer from a dealer. Once your car is collected, your £50 gift card is emailed within about 7 days.',
    ],
    terms: [
      'You must open the referral link before you start selling — Motorway cannot add a referral retrospectively.',
      'Not available if you have sold a car with Motorway in the last 12 months or have already been referred by someone else.',
      'The car must be sold through Motorway’s daily sale to its dealer network and collected. Sales through partner services (such as CarTakeBack) do not count.',
      'Selling with Motorway is free and you are never obliged to accept an offer.',
    ],
    faqs: [
      {
        q: 'How does the Motorway refer-a-friend scheme work?',
        a: 'Open my referral link before you start selling your car with Motorway. Once your car is sold through the daily sale and collected by the dealer, we each get a £50 Amazon.co.uk Gift Card.',
      },
      {
        q: 'Is there a Motorway referral code?',
        a: 'No code is needed. Motorway’s refer-a-friend scheme is run by Mention Me and tracked through the referral link, so open it before you get your valuation.',
      },
      {
        q: 'When will I get my Motorway gift card?',
        a: 'Motorway emails your £50 Amazon.co.uk Gift Card automatically, usually within 7 days of your sale completing and your car being collected. You do not need to claim it.',
      },
      {
        q: 'Does it cost anything to sell my car with Motorway?',
        a: 'No. Motorway is free for sellers — dealers pay to buy through the platform — and you are not obliged to accept any offer.',
      },
    ],
    keywords: ['Motorway referral', 'Motorway refer a friend', 'Motorway £50 Amazon voucher', 'sell my car online', 'vehicle'],
    lastChecked: '2026-12-23',
  },
  {
    slug: 'airvpn',
    name: 'AirVPN',
    category: 'VPN & privacy',
    tagline: 'A privacy-first VPN — my link supports me at no extra cost to you',
    summary:
      'A VPN run by activists and hacktivists in defence of privacy and net neutrality, with WireGuard and OpenVPN, port forwarding and a no-logging policy.',
    about:
      'AirVPN is a VPN service based on WireGuard and OpenVPN, operated by activists and hacktivists in defence of net neutrality, privacy and against censorship. It does not log your traffic, supports port forwarding, and its Eddie client is free and open source. You can also use the official WireGuard or OpenVPN apps with config files generated in your account. Plans range from a few days to several years, and cryptocurrency is accepted.',
    url: 'https://airvpn.org/?referred_by=697923',
    website: 'https://airvpn.org',
    brandColor: '#1f5f9e',
    titleHook: 'Privacy-First, No-Logs VPN',
    youGet: {
      headline: 'Standard pricing — no extra discount',
      detail:
        'AirVPN does not give referred customers a discount, so you pay the normal price. Nothing about your account or your privacy changes — the link simply credits me for recommending it.',
    },
    iGet: {
      headline: '20% of your first purchase as AirVPN credit',
      detail:
        'When you buy AirVPN for the first time, AirVPN credits me 20% of the net price as account credit. It is paid by AirVPN and is never added to your bill.',
    },
    steps: [
      'Open my AirVPN link — it sets a referral cookie on airvpn.org that lasts one month.',
      'Create your AirVPN account in the same browser.',
      'Choose a plan and pay — AirVPN accepts several payment methods, including cryptocurrency.',
      'Download the Eddie client, or generate a WireGuard/OpenVPN config in your account, and connect.',
    ],
    terms: [
      'The referral is tracked by a cookie that lasts one month, so create your account in the same browser within a month.',
      'If you followed someone else’s AirVPN referral link first, their referral takes priority for that month.',
      'Only your first purchase counts towards the referral.',
      'AirVPN services are not available to residents of Italy.',
    ],
    faqs: [
      {
        q: 'Does AirVPN have a referral discount?',
        a: 'No. AirVPN’s referral programme rewards the person who recommends it, not the new customer, so you pay the standard price either way. I list it because it is the VPN I use, and I would rather be upfront about how the link works.',
      },
      {
        q: 'How does the AirVPN referral link work?',
        a: 'Opening the link sets a “referred_by” cookie on airvpn.org for one month. If you create an account in that browser and buy a plan, AirVPN credits me 20% of your first purchase as account credit.',
      },
      {
        q: 'Is there an AirVPN referral code?',
        a: 'No code is needed. AirVPN tracks referrals through the link and a browser cookie, so just open the link before you create your account.',
      },
      {
        q: 'Does using a referral link affect my privacy?',
        a: 'No. AirVPN shows me that a new account was linked to my referral and the credit I earned. Your VPN traffic and connection activity are never shared with me.',
      },
    ],
    keywords: ['AirVPN referral link', 'AirVPN referral', 'AirVPN coupon', 'no-logs VPN', 'WireGuard VPN'],
    lastChecked: '2026-12-23',
  },
];
