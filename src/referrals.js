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
  {
    slug: 'airbnb',
    name: 'Airbnb',
    category: 'Hosting',
    tagline: 'Start hosting your home — my link supports me at no cost to you',
    summary:
      'List your home on Airbnb and earn from guests, with step-by-step listing tools, pricing tips and AirCover protection for hosts.',
    about:
      'Airbnb is an online marketplace for short-term stays, experiences and services. As a host you create a listing for your home, set your own prices, availability and house rules, and Airbnb handles bookings, payments and messaging. Every host gets AirCover for Hosts, which includes damage protection and liability insurance. Listing is free; Airbnb takes a service fee from each booking.',
    url: 'https://www.airbnb.co.uk/rp/stephp2808?s=67&unique_share_id=58a506e7-0876-4300-85f2-0ec959f1d533',
    website: 'https://www.airbnb.co.uk',
    brandColor: '#ff385c',
    titleHook: 'Start Hosting Your Home',
    youGet: {
      headline: 'Airbnb’s standard host offer — no extra bonus',
      detail:
        'Airbnb’s host referral programme rewards the person who refers you, not the new host, so you list and earn exactly as you would without the link. Your fees and payouts are unaffected.',
    },
    iGet: {
      headline: 'A cash reward from Airbnb after your first booking',
      detail:
        'I may earn a reward when you use my referral link to start hosting. Airbnb pays it after your first qualifying booking completes; the amount depends on where your listing is and is never deducted from your earnings.',
    },
    steps: [
      'Open my Airbnb host referral link and select “Create your listing”.',
      'Publish an entire home listing — for example a flat, house or cabin.',
      'Accept and complete your first booking within 180 days of starting your listing.',
      'That’s it — Airbnb pays the referral reward to me about 30 days later, at no cost to you.',
    ],
    terms: [
      'For people publishing an Airbnb listing as an owner for the first time, in an eligible country.',
      'The listing must be an entire home. Private rooms, shared rooms, hotel rooms, republished listings and listings connected through an API do not count.',
      'Your first booking must be completed within 180 days of starting your listing through the link, and be worth at least US$100 (or the local equivalent) before taxes and fees.',
      'Airbnb shows the person who referred you your listing’s progress — for example when it is published and when its first booking completes. If you’d rather not share that, list directly on Airbnb instead.',
    ],
    faqs: [
      {
        q: 'Do new hosts get a bonus from an Airbnb referral link?',
        a: 'No. Airbnb’s host referral programme pays a reward to the person who refers you, not to the new host. You list and earn exactly as you would otherwise.',
      },
      {
        q: 'How does the Airbnb host referral work?',
        a: 'Open my referral link and create your listing from that page. Once you publish an entire home and complete your first qualifying booking within 180 days, Airbnb pays me a cash reward. It does not change your fees or payouts.',
      },
      {
        q: 'Is there an Airbnb referral code for hosts?',
        a: 'No code is needed. Airbnb tracks host referrals through the link, so open it and start your listing from there.',
      },
      {
        q: 'Can I get a discount on an Airbnb stay through this link?',
        a: 'No. This is a host referral link for people listing their home, not a guest discount for booking a stay.',
      },
    ],
    keywords: ['Airbnb host referral', 'Airbnb referral link', 'become an Airbnb host', 'list my home on Airbnb', 'holiday let'],
    lastChecked: '2026-12-23',
  },
  {
    slug: 'aj-bell',
    name: 'AJ Bell',
    category: 'Investing',
    tagline: 'A £100 Amazon gift card each when you invest £10,000',
    summary:
      'A UK investment platform for Stocks and shares ISAs, Lifetime ISAs, SIPP pensions and dealing accounts, with funds, shares, ETFs and ready-made portfolios.',
    about:
      'AJ Bell is a FTSE 250-listed UK investment platform regulated by the Financial Conduct Authority. You can hold funds, shares, investment trusts, ETFs and bonds in a Stocks and shares ISA, Lifetime ISA, SIPP (self-invested personal pension) or general Dealing account, or choose one of its ready-made portfolios. You can also transfer existing ISAs and pensions in. The value of investments can go down as well as up, so you may get back less than you invest.',
    url: 'https://ajbell.mention-me.com/m/ol/kj9reyey-steph-pieri',
    website: 'https://www.ajbell.co.uk',
    brandColor: '#d50032',
    titleHook: '£100 Amazon Gift Card',
    youGet: {
      headline: '£100 Amazon.co.uk gift card',
      detail:
        'Open an AJ Bell SIPP, ISA, Lifetime ISA or Dealing account through my link and add or transfer in a combined £10,000 or more within 120 days. You get a £100 Amazon.co.uk Gift Card by email.',
    },
    iGet: {
      headline: '£100 Amazon.co.uk gift card',
      detail: 'I get the same £100 Amazon.co.uk Gift Card once your accounts reach the £10,000 qualifying amount.',
    },
    steps: [
      'Open my AJ Bell referral link and enter your name and email — use the same email you will use for your AJ Bell account.',
      'Open a SIPP, Stocks and shares ISA, Lifetime ISA or Dealing account with AJ Bell.',
      'Add money or transfer in a combined £10,000 or more within 120 days of applying.',
      'Your £100 Amazon.co.uk Gift Card is emailed about 30 days after the full amount arrives.',
    ],
    terms: [
      'For people who are not already AJ Bell customers. If more than one person refers you, the first referral counts.',
      'You need £10,000 or more across your new accounts within 120 days of applying, and it must still be there when the gift card is sent. Lump sums and transfers both count.',
      'If you withdraw or transfer out more than 75% of the value within 12 months, AJ Bell may claim back the reward’s value.',
      'Capital at risk: the value of investments can go down as well as up and you may get back less than you put in. This page is not financial advice.',
    ],
    faqs: [
      {
        q: 'How does the AJ Bell refer-a-friend offer work?',
        a: 'Open my referral link, enter your details, then open an AJ Bell SIPP, ISA, Lifetime ISA or Dealing account. Add or transfer in a combined £10,000 or more within 120 days and we each get a £100 Amazon.co.uk Gift Card.',
      },
      {
        q: 'Do ISA or pension transfers count towards the £10,000?',
        a: 'Yes. Transfers from other providers count, as do lump sums. You can split the £10,000 across more than one new AJ Bell account.',
      },
      {
        q: 'When will I get my AJ Bell gift card?',
        a: 'AJ Bell emails it about 30 days after the full £10,000 arrives, as long as your balance is still at least £10,000 on the day it is sent.',
      },
      {
        q: 'Is there an AJ Bell referral code?',
        a: 'No code is needed. The offer is run by Mention Me and tracked through the referral link and your email address, so use the same email for your AJ Bell account.',
      },
    ],
    keywords: ['AJ Bell refer a friend', 'AJ Bell referral', 'AJ Bell £100 Amazon voucher', 'stocks and shares ISA offer', 'SIPP transfer offer'],
    lastChecked: '2026-12-23',
  },
  {
    slug: 'lloyds-bank',
    name: 'Lloyds Bank',
    category: 'Banking',
    tagline: '£30 cash each when you open your first Lloyds current account',
    summary:
      'A UK high-street bank with a highly rated mobile app, contactless cards, branches nationwide and FSCS protection for eligible deposits.',
    about:
      'Lloyds Bank is one of the UK’s largest high-street banks. Its personal current accounts come with a contactless debit card, a mobile app with spending insights and card controls, Save the Change, and access to branches across the country. Eligible deposits are protected by the Financial Services Compensation Scheme (FSCS). Overdrafts are available subject to approval.',
    url: 'https://apply.lloydsbank.co.uk/pca/onboard/lloyds/index-app.html?from=ob&channel=referrals&journeyType=raf&referralToken=Jsom+9JLVE2mDMi6xwjKU8oSxThACArRs+C5m1OE/3E=',
    website: 'https://www.lloydsbank.com',
    brandColor: '#11b67a',
    youGet: {
      headline: '£30 cash',
      detail:
        'Download the Lloyds app through my link and open your first Lloyds current account. Lloyds pays £30 into your new account within 35 days.',
    },
    iGet: {
      headline: '£30 cash',
      detail: 'I also get £30 from Lloyds once your new account is open.',
    },
    steps: [
      'Open my Lloyds referral link on your phone.',
      'Download the Lloyds app from the link and apply for a personal current account.',
      'Keep your sole account open — your £30 is paid in within 35 days.',
      'Switching from another bank? You may also qualify for a separate Lloyds switching offer.',
    ],
    terms: [
      'For people new to Lloyds — no current account, savings account, credit card, loan or mortgage, and not an additional cardholder.',
      'You must open a sole current account. Under 19, Smart Start, Student, Money Smart and Expresscash accounts do not qualify.',
      'Lloyds referral links expire 14 days after they are created. I refresh mine regularly, but an account opened through an expired link does not earn a reward.',
      'Overdrafts are subject to approval. Lloyds can change or withdraw the offer at any time.',
    ],
    faqs: [
      {
        q: 'How much is the Lloyds refer-a-friend bonus?',
        a: '£30 for you and £30 for the person who referred you, paid as cash within 35 days of your account being opened.',
      },
      {
        q: 'Can I get the Lloyds referral bonus and a switching offer?',
        a: 'Yes. Lloyds says the refer-a-friend reward can be paid alongside a switching offer, so you could be paid twice if you qualify for both.',
      },
      {
        q: 'Is there a Lloyds referral code?',
        a: 'No code is needed. The referral is tracked through the link, which takes you to download the Lloyds app and apply. Open it before you apply.',
      },
      {
        q: 'Why does my Lloyds referral link say it has expired?',
        a: 'Lloyds referral links only last 14 days. If my link has expired, you can still open an account but the £30 will not be paid — let me know and I will update it.',
      },
    ],
    keywords: ['Lloyds refer a friend', 'Lloyds Bank referral', 'Lloyds £30 bonus', 'bank account sign up bonus', 'current account offer'],
    lastChecked: '2026-12-23',
  },
  {
    slug: 'topcashback',
    name: 'TopCashback',
    category: 'Cashback',
    tagline: 'A £10 sign-up bonus on top of your cashback',
    summary:
      'The UK cashback site that pays you back when you shop online, book travel or switch providers through it — at thousands of retailers.',
    about:
      'TopCashback is a free UK cashback website. Click through to a retailer from TopCashback before you buy, and the commission the retailer pays for the sale is passed back to you as cashback. It covers thousands of shops, travel sites, broadband and insurance providers. Once your cashback is approved by the retailer, you can withdraw it to your bank account or exchange it for gift cards. Plus membership adds a cashback bonus for a small annual fee.',
    url: 'https://www.topcashback.co.uk/ref/member1295284421137',
    website: 'https://www.topcashback.co.uk',
    brandColor: '#d6165a',
    youGet: {
      headline: '£10 sign-up bonus',
      detail:
        'Join TopCashback through my link and earn your first £10 of cashback within 180 days. TopCashback then adds a £10 sign-up bonus to your account. This bonus is for new members joining by 31 January 2027.',
    },
    iGet: {
      headline: 'Up to £25 cashback',
      detail: 'TopCashback pays me a referral bonus of up to £25 once your first £10 of cashback is approved.',
    },
    steps: [
      'Open my TopCashback referral link and create your free account.',
      'Confirm your email address to activate your account.',
      'Shop as usual, starting each purchase from TopCashback, until you have earned £10 of cashback within 180 days.',
      'Once that cashback is approved, your £10 sign-up bonus is added and you can withdraw it.',
    ],
    terms: [
      'For new TopCashback members only, who join through a referral link.',
      'Cashback from some brands, bonus promotions and new member deals does not count towards the £10 threshold.',
      'The sign-up bonus amount and dates are set by TopCashback and can change; the offer shown when you join is the one that applies.',
      'One account per person. Bonuses are withdrawn by bank transfer.',
    ],
    faqs: [
      {
        q: 'How do I get the TopCashback sign-up bonus?',
        a: 'Join through my referral link, then earn £10 of eligible cashback within 180 days. Once the retailer approves your cashback, TopCashback adds the £10 sign-up bonus to your account.',
      },
      {
        q: 'Is TopCashback free?',
        a: 'Yes. A Classic membership is free. Plus membership costs a small annual fee and adds a bonus on your cashback, but you do not need it to get the sign-up bonus.',
      },
      {
        q: 'Is there a TopCashback referral code?',
        a: 'No code is needed. TopCashback tracks referrals through the link, so open it and sign up on the same visit.',
      },
      {
        q: 'How long does TopCashback cashback take?',
        a: 'Cashback first shows as pending, then becomes payable once the retailer confirms the purchase. This often takes a few weeks, and longer for travel bookings.',
      },
    ],
    keywords: ['TopCashback referral', 'TopCashback sign up bonus', 'TopCashback refer a friend', 'cashback site UK'],
    lastChecked: '2026-12-23',
  },
  {
    slug: 'quidco',
    name: 'Quidco',
    category: 'Cashback',
    tagline: 'A £10 bonus for you when you start earning cashback',
    summary:
      'A UK cashback site that pays you back when you shop online, compare insurance or buy gift cards through it — at thousands of retailers.',
    about:
      'Quidco is a free UK cashback website and app. Start your purchase from Quidco and the retailer’s commission is passed back to you as cashback. It covers thousands of shops, holidays and utilities, plus Quidco Compare for insurance, energy and broadband, and discounted gift cards. Once cashback is confirmed you can withdraw it to your bank account or PayPal, or boost it as a gift card. Quidco Premium adds higher rates for £1 in any month you earn cashback.',
    url: 'https://quidco.com/raf/3890309/',
    website: 'https://www.quidco.com',
    brandColor: '#186ebc',
    youGet: {
      headline: '£10 referral bonus',
      detail:
        'Join Quidco through my link and, once you have earned £5 of confirmed cashback, Quidco adds a £10 referral bonus to your account.',
    },
    iGet: {
      headline: 'Up to £25 referral bonus',
      detail: 'Quidco pays me a referral bonus of up to £25 at the same time as yours, once your first £5 of cashback is confirmed.',
    },
    steps: [
      'Open my Quidco referral link and join for free.',
      'Start each purchase from Quidco — on the website, the app or the browser extension.',
      'Earn £5 of confirmed cashback; it can be spread across several purchases.',
      'Your £10 referral bonus is added to your Quidco account as soon as that cashback is confirmed.',
    ],
    terms: [
      'For new Quidco members who sign up through a referral link.',
      'Cashback from gift cards, bonus cashback promotions and no-spend offers (such as free SIMs, surveys or insurance quotes) does not count towards the £5.',
      'The bonus amount can change; you get the amount shown when you sign up.',
      'One account per person. Quidco can withhold a bonus for referrals that break its terms.',
    ],
    faqs: [
      {
        q: 'How do I get the Quidco referral bonus?',
        a: 'Join Quidco through my referral link, then earn £5 of confirmed cashback from your own purchases. Quidco then adds your £10 referral bonus to your account.',
      },
      {
        q: 'Does the £5 of cashback have to come from one purchase?',
        a: 'No. Your £5 of confirmed cashback can be spread across several eligible purchases.',
      },
      {
        q: 'Is there a Quidco referral code?',
        a: 'No code is needed. Quidco tracks referrals through the link, so you must sign up through it to qualify.',
      },
      {
        q: 'Is Quidco free to use?',
        a: 'Yes. A Basic account is free. Quidco Premium costs £1 in any month you earn cashback and adds higher rates, but you do not need it for the referral bonus.',
      },
    ],
    keywords: ['Quidco referral', 'Quidco refer a friend', 'Quidco sign up bonus', 'cashback site UK'],
    lastChecked: '2026-12-23',
  },
  {
    slug: 'fusion-fibre',
    name: 'Fusion Fibre Group',
    category: 'Broadband',
    tagline: '£40 cash for you when you switch to full-fibre broadband',
    titleHook: '£40 cash reward',
    summary:
      'A UK full-fibre broadband provider with symmetric speeds up to 900 Mbps, free installation and a free router on every package.',
    about:
      'Fusion Fibre Group is a UK internet service provider selling full-fibre (FTTP) broadband over its own and partner networks. Packages run from about 115 Mbps up to 900 Mbps, with the same upload and download speeds, and every package includes a free router, free installation and no activation fee. Switching uses One Touch Switch, so Fusion Fibre arranges the move from your old provider. Installations usually take one to three hours. Its refer-a-friend programme is run by Aklamio, which tracks referrals and pays cash rewards.',
    url: 'https://aklam.io/yNNxRHl4',
    website: 'https://www.fusionfibregroup.co.uk',
    brandColor: '#fa0a4b',
    youGet: {
      headline: '£40 cash reward',
      detail:
        'Order Fusion Fibre broadband through my link and you get a £40 cash reward once you are installed and have paid your first bill. Aklamio pays the reward, and you track it in your free Aklamio account.',
    },
    iGet: {
      headline: '£40 cash reward',
      detail: 'I get £40 too, paid at the same time as yours once you are installed and your first bill is paid.',
    },
    steps: [
      'Open my Fusion Fibre referral link.',
      'Enter your email address so Aklamio can link your order to my referral.',
      'Order online with the postcode checker, or by phone, quoting the reward code shown on the referral page.',
      'Get installed and pay your first bill; your £40 reward is then paid out through Aklamio.',
    ],
    terms: [
      'For new Fusion Fibre Group customers ordering through a referral link, at an address Fusion Fibre can connect.',
      'The reward is paid once you are installed and have paid your first bill, and only if your account is not in arrears.',
      'Rewards are paid through Aklamio, Fusion Fibre’s referral partner, under its conditions of participation.',
      'The reward amount can change; you get the amount shown when you order.',
    ],
    faqs: [
      {
        q: 'How much is the Fusion Fibre referral reward?',
        a: 'You and I each get a £40 cash reward when you switch to Fusion Fibre Group through my referral link.',
      },
      {
        q: 'When do I get my Fusion Fibre referral reward?',
        a: 'Once your broadband is installed and your first bill is paid. You can follow its progress in your Aklamio referral account.',
      },
      {
        q: 'Who is Aklamio?',
        a: 'Aklamio is the company that runs Fusion Fibre Group’s referral programme. It links your order to my referral and pays out the cash rewards.',
      },
      {
        q: 'Can I order Fusion Fibre by phone and still get the reward?',
        a: 'Yes. Open my referral link first, then call the number on the referral page and quote the reward code shown there.',
      },
    ],
    keywords: ['Fusion Fibre referral', 'Fusion Fibre Group refer a friend', 'Fusion Fibre reward code', 'full fibre broadband UK'],
    lastChecked: '2026-12-23',
  },
];
