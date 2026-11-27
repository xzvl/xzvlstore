// Default copy for the five legal / help pages edited in /admin/content/<page>.
// Written from how the store actually works today (checkout, pre-orders, J&T
// shipping, pickup, purchase limits, accounts, Supabase / Resend / Messenger).
// Imported by lib/site-content.ts, so it must stay free of server-only imports.
// Bodies are HTML so the WYSIWYG editor can load and re-save them as-is.

export const DEFAULT_PRIVACY_BODY = `
<p>xzvl.store ("we", "us") is an online store selling authentic Beyblade products in the Philippines. This policy explains what information we collect when you browse, create an account, order or pre-order, how we use it, and the choices you have.</p>

<h2>Information we collect</h2>
<ul>
<li><strong>Account details</strong> – your name, email address, phone number and password when you sign up or log in. Passwords are handled by our authentication provider and are never visible to us.</li>
<li><strong>Order details</strong> – the items you buy or pre-order, quantities, totals, payment method, order notes and order history.</li>
<li><strong>Delivery and billing addresses</strong> – including province, city, postcode and contact number, saved to your account so checkout is faster.</li>
<li><strong>Payment proof</strong> – the screenshot of your payment that you upload at checkout or on a pre-order. We never ask for, see or store your card, e-wallet PIN or online banking credentials; you pay directly through our listed payment channels (for example GCash, bank transfer or Maya).</li>
<li><strong>Social profile</strong> – your Facebook name or link, when a pre-order form asks for it so we can match your order to your Messenger conversation.</li>
<li><strong>Account activity</strong> – products you favourite, items on your waitlist, and notes we keep about the standing of your account (for example, if an order was left unpaid).</li>
<li><strong>Basic technical data</strong> – such as your device and browser type, and your light or dark display preference, which is stored in your browser.</li>
</ul>

<h2>How we use your information</h2>
<ul>
<li>To process, confirm, ship and support your orders and pre-orders.</li>
<li>To verify payments, including by reading the amount and reference from the payment screenshot you upload.</li>
<li>To email you order confirmations, status updates and – if you joined a waitlist – a notice when a product becomes available.</li>
<li>To enforce per-customer purchase limits and protect the store from fraud and abuse.</li>
<li>To keep our records, including accounting and tax records required by Philippine law.</li>
<li>To answer questions you send us through Messenger or our social media pages.</li>
</ul>

<h2>Who we share it with</h2>
<p>We do not sell your personal information. We share only what is needed with the services that run the store:</p>
<ul>
<li><strong>J&amp;T Express</strong> – your name, delivery address and contact number so your parcel can be delivered (not shared for pickup orders).</li>
<li><strong>Supabase</strong> – hosts our database, authentication and uploaded files, including payment screenshots.</li>
<li><strong>Resend</strong> – delivers the transactional emails we send you.</li>
<li><strong>Vercel</strong> – hosts the website.</li>
<li><strong>Meta (Messenger)</strong> – if you message us through the chat button, that conversation is handled under Meta's own privacy policy.</li>
</ul>
<p>We may also disclose information when required by law or to protect our rights.</p>

<h2>Cookies and local storage</h2>
<p>We use only what the store needs to work: a sign-in session, your shopping cart and your theme preference. We do not use advertising cookies.</p>

<h2>How long we keep it</h2>
<p>We keep account and order information for as long as your account is active and for as long as needed to meet our accounting, tax and dispute-handling obligations. Payment screenshots are kept with the related order.</p>

<h2>Your rights</h2>
<p>Under the Philippine Data Privacy Act of 2012 you may ask to access, correct or delete your personal information, or object to how it is used. You can update your name, phone and addresses yourself in <strong>My Account</strong>. For anything else, message us on our official Facebook page. We may need to keep certain records to comply with the law.</p>

<h2>Security</h2>
<p>Your data is stored with reputable providers and access to our admin tools is restricted. No online service is completely secure, so please use a strong, unique password and keep it private.</p>

<h2>Children</h2>
<p>The store is intended for adults. If you are under 18, please order with a parent or guardian.</p>

<h2>Changes to this policy</h2>
<p>We may update this policy as the store changes. The latest version is always on this page.</p>

<h2>Contact</h2>
<p>Questions about your privacy? Reach us through our official Facebook page, <a href="https://www.facebook.com/xzviel">facebook.com/xzviel</a>.</p>
`.trim();

export const DEFAULT_RETURN_BODY = `
<p>We want you to be happy with your order. Because we sell collectible items, please read how returns, refunds and cancellations work before you buy.</p>

<h2>Authenticity</h2>
<p>We sell authentic products from Takara Tomy and Hasbro. If an item you received turns out not to be what you ordered, we will make it right.</p>

<h2>When you can return or get a refund</h2>
<ul>
<li>The item arrived <strong>damaged or defective</strong>.</li>
<li>You received the <strong>wrong item</strong> or a wrong quantity.</li>
<li>Part of your order is <strong>missing</strong> from the parcel.</li>
<li>We could not fulfil your order (for example, the item went out of stock after payment).</li>
</ul>

<h2>How to report a problem</h2>
<ol>
<li>Message our official Facebook page, <a href="https://www.facebook.com/xzviel">facebook.com/xzviel</a>, as soon as you receive your parcel.</li>
<li>Include your order details and clear photos or an unboxing video showing the parcel, the shipping label and the problem.</li>
<li>We will review it and tell you whether it is eligible for a replacement or a refund.</li>
</ol>
<p>Please keep the original packaging until your report is resolved. Unboxing evidence helps us – and the courier – resolve claims quickly.</p>

<h2>What we cannot accept</h2>
<ul>
<li>Change of mind, or items that were opened, played with or used.</li>
<li>Damage caused after delivery.</li>
<li>Reports made without photo or video evidence.</li>
</ul>

<h2>Cancelling an order</h2>
<ul>
<li><strong>Regular orders</strong> can be cancelled before they are shipped. Message us as early as possible.</li>
<li><strong>Pre-orders cannot be cancelled</strong> once placed. A pre-order is only voided if the total number of pre-orders does not meet the required allocation. Down payments are not refundable when you cancel a pre-order on your own.</li>
</ul>

<h2>Pre-orders we cannot fulfil</h2>
<p>If a pre-order is voided because the allocation was not met, or the release is cancelled, your payment is refunded in full.</p>

<h2>How refunds are paid</h2>
<p>Approved refunds are sent back through the same channel you paid with (for example GCash or bank transfer), and the order is marked <strong>Refunded</strong> in your account. Shipping fees already paid to the courier are refunded only when the problem was our error.</p>

<h2>Shipping for replacements</h2>
<p>When a replacement is approved because of our error, we cover the shipping. Orders for pickup should be checked at the time of pickup.</p>
`.trim();

export const DEFAULT_TERMS_BODY = `
<p>By browsing xzvl.store, creating an account, ordering or pre-ordering, you agree to these terms. If you do not agree, please do not use the store.</p>

<h2>1. Using the store</h2>
<ul>
<li>You must provide accurate information and keep your account details up to date.</li>
<li>You are responsible for activity on your account and for keeping your password private.</li>
<li>We may refuse service, cancel orders or suspend accounts that show fraud, abuse, or repeated unpaid orders.</li>
</ul>

<h2>2. Products and prices</h2>
<ul>
<li>All prices are in Philippine Peso (₱).</li>
<li>Product details, images and availability can change. A product may also be marked as a <strong>pre-order</strong>, <strong>sneak peek</strong> or <strong>sold out</strong>.</li>
<li>If a price or stock level is wrong, we may correct it and contact you before processing your order.</li>
<li>Sale prices apply only during the sale period shown on the product.</li>
</ul>

<h2>3. Purchase limits</h2>
<p>Some products have a per-customer purchase limit. The limit is a rolling window: quantities from your non-cancelled orders over the last 7 days count toward it, and free up again after that. We may reduce or cancel orders that go over a limit.</p>

<h2>4. Orders and payment</h2>
<ul>
<li>Pay using one of the payment methods listed at checkout and upload a screenshot of your payment.</li>
<li>An order is only confirmed after we verify your payment. You will receive an email, and your order status updates in your account.</li>
<li>After placing an order, send a screenshot of the confirmation message to our official Facebook page to help us confirm it.</li>
<li>Cash is accepted for pickup orders only.</li>
<li>Orders left unpaid or unverified may be cancelled.</li>
</ul>

<h2>5. Pre-orders</h2>
<ul>
<li>A pre-order reserves an item that has not been released or has not yet arrived in our stock. Some pre-orders require a down payment, shown on the form.</li>
<li>Pre-orders <strong>cannot be cancelled</strong> once placed. A reservation is only voided if the total number of pre-orders does not meet the required allocation, in which case we refund your payment.</li>
<li>Release dates and arrival times are estimates and may change with the manufacturer or supplier.</li>
<li>A pre-order that is on <strong>hold</strong> needs action from you (for example, completing payment) before it is confirmed.</li>
</ul>

<h2>6. Shipping and pickup</h2>
<ul>
<li>We deliver within the Philippines through J&amp;T Express. The shipping fee is calculated from your address and the size and weight of your parcel, and is shown before you place the order.</li>
<li>Pickup is available for free. We will message you with the location and schedule once your order is ready.</li>
<li>Delivery times depend on the courier. Once a parcel has been handed to the courier, delays are outside our control.</li>
<li>Make sure your address and phone number are correct. Failed deliveries caused by wrong details may be charged to you.</li>
</ul>

<h2>7. Returns and refunds</h2>
<p>Returns, refunds and cancellations are covered in our <a href="/return-policy">Refund Policy</a>.</p>

<h2>8. Waitlist and notifications</h2>
<p>You can join a waitlist for sneak peeks and sold-out items. A waitlist notice is not a reservation – stock is available on a first come, first served basis.</p>

<h2>9. Accounts in poor standing</h2>
<p>We may restrict ordering for accounts that repeatedly fail to pay for or claim their orders, or that otherwise break these terms. You will see a notice in your account when this applies.</p>

<h2>10. Intellectual property</h2>
<p>Beyblade, Takara Tomy, Hasbro and related names and images belong to their respective owners. We are an independent reseller and are not affiliated with them. Our own content, design and branding may not be copied without permission.</p>

<h2>11. Liability</h2>
<p>We do our best to keep the store accurate and available, but it is provided "as is". To the extent allowed by law, our liability for any order is limited to the amount you paid for it.</p>

<h2>12. Privacy</h2>
<p>How we handle your information is described in our <a href="/privacy-policy">Privacy Policy</a>.</p>

<h2>13. Changes and governing law</h2>
<p>We may update these terms at any time; the latest version is on this page. These terms are governed by the laws of the Republic of the Philippines.</p>

<h2>14. Contact</h2>
<p>Questions? Message our official Facebook page, <a href="https://www.facebook.com/xzviel">facebook.com/xzviel</a>.</p>
`.trim();

export const DEFAULT_HOW_TO_USE_BODY = `
<p>New to xzvl.store? Here is how to shop, pre-order and manage your orders.</p>

<h2>1. Create an account</h2>
<ol>
<li>Select <strong>Sign up</strong> and enter your details. You can log in later, or use <strong>Forgot password</strong> to reset it by email.</li>
<li>In <strong>My Account → Profile</strong>, fill in your name and phone number.</li>
<li>In <strong>Shipping</strong> and <strong>Billing</strong>, save your addresses so checkout is pre-filled.</li>
</ol>

<h2>2. Find your products</h2>
<ul>
<li>Browse the menu by brand (Takara Tomy, Hasbro), <strong>New Arrivals</strong> and <strong>Bundles</strong>.</li>
<li>Use the search bar and the filters to narrow by brand, category and price.</li>
<li>Tap the heart to save an item to your <strong>Favorites</strong>.</li>
<li>If an item is sold out or a sneak peek, choose <strong>Add to Waitlist</strong> or <strong>Notify Me When Available</strong> and we will email you.</li>
</ul>

<h2>3. Place an order</h2>
<ol>
<li>Add items to your cart. Some products have a per-customer purchase limit, shown on the product.</li>
<li>Open your cart and go to <strong>Checkout</strong>.</li>
<li>Enter or confirm your contact details and address.</li>
<li>Choose how to receive your order:
  <ul>
  <li><strong>J&amp;T Express</strong> – delivered to your door. Select your province and city and the shipping fee is shown automatically.</li>
  <li><strong>Pickup</strong> – no shipping fee. We will message you the pickup details.</li>
  </ul>
</li>
<li>Pick a payment method, send your payment using the account details or QR code shown, then <strong>upload a screenshot</strong> of the payment.</li>
<li>Submit your order.</li>
<li>Take a screenshot of the confirmation message and send it to our official Facebook page, <a href="https://www.facebook.com/xzviel">facebook.com/xzviel</a>, so we can confirm your order.</li>
</ol>

<h2>4. Pre-order a new release</h2>
<ol>
<li>Open <strong>Pre-Order</strong> from the menu and choose the products and quantities you want.</li>
<li>Fill in your details and delivery method.</li>
<li>If the product requires a down payment, pay the amount shown, choose your payment method and upload your proof of payment.</li>
<li>Read the pre-order policy, then submit. Pre-orders cannot be cancelled once placed.</li>
</ol>
<p>If a pre-order shows as <strong>On hold</strong> in your account, it is waiting for something from you – open it to see what is needed.</p>

<h2>5. Track your order</h2>
<ul>
<li>Go to <strong>My Account → Orders</strong> to see each order's status and details.</li>
<li>We also email you when your order is confirmed or updated.</li>
</ul>

<h2>Need help?</h2>
<p>Tap the chat button to message us on Messenger, or find us on our social media pages. See the <a href="/faqs">FAQs</a> for quick answers.</p>
`.trim();

export const DEFAULT_FAQS_BODY = `
<h2>Ordering</h2>
<h3>Are your products authentic?</h3>
<p>Yes. We sell authentic Beyblade products from Takara Tomy and Hasbro.</p>
<h3>Do I need an account to order?</h3>
<p>Yes. An account lets us keep your addresses and order history together and lets you track your orders.</p>
<h3>Why can't I add more of a product to my cart?</h3>
<p>Some products have a per-customer purchase limit. The limit counts what you bought over the last 7 days (cancelled and refunded orders don't count), so you can order again once that window passes.</p>
<h3>An item is sold out. Can I still get it?</h3>
<p>Add it to your waitlist, or choose <strong>Notify Me When Available</strong> on sneak peeks. We will email you if it comes back. A waitlist is not a reservation, so stock goes first come, first served.</p>

<h2>Payment</h2>
<h3>What payment methods do you accept?</h3>
<p>The available methods, such as GCash, bank transfer or Maya, are shown at checkout together with the account details or QR code. Cash is accepted for pickup orders only.</p>
<h3>Why do I need to upload a screenshot?</h3>
<p>We verify every payment by hand. Your screenshot lets us match the payment to your order. Your order is confirmed after we verify it.</p>
<h3>What should I do after I submit my order?</h3>
<p>Take a screenshot of the confirmation message and send it to our official Facebook page, <a href="https://www.facebook.com/xzviel">facebook.com/xzviel</a>.</p>

<h2>Pre-orders</h2>
<h3>What is a pre-order?</h3>
<p>A pre-order lets you reserve a release before it arrives. Some pre-orders need a down payment, which is shown on the form.</p>
<h3>Can I cancel a pre-order?</h3>
<p>No. Pre-orders cannot be cancelled once placed. A reservation is only voided if the total number of pre-orders does not meet the required allocation, and in that case you are refunded.</p>
<h3>What does "On hold" mean?</h3>
<p>Your pre-order is waiting for something from you, such as completing payment. Open it in <strong>My Account → Orders</strong> to see what is needed.</p>

<h2>Shipping and pickup</h2>
<h3>How do you deliver?</h3>
<p>We ship nationwide through J&amp;T Express. The shipping fee is worked out from your province and city and the size and weight of your parcel, and is shown before you pay.</p>
<h3>Can I pick up my order?</h3>
<p>Yes, pickup is free. Choose <strong>Pickup</strong> at checkout and we will message you the location and schedule once your order is ready.</p>
<h3>How long does delivery take?</h3>
<p>It depends on the courier and your location. Pre-orders ship after the product arrives.</p>

<h2>Returns and refunds</h2>
<h3>What if my item is damaged or wrong?</h3>
<p>Message our Facebook page right away with your order details and photos or an unboxing video. See the <a href="/return-policy">Refund Policy</a> for more.</p>
<h3>Can I return an item because I changed my mind?</h3>
<p>No. Opened or used items and change-of-mind returns are not accepted.</p>

<h2>Account</h2>
<h3>How do I change my address or phone number?</h3>
<p>Go to <strong>My Account</strong> and update <strong>Profile</strong>, <strong>Shipping</strong> or <strong>Billing</strong>.</p>
<h3>I forgot my password.</h3>
<p>On the login page, select <strong>Forgot password</strong> and follow the link we email you.</p>
<h3>I see a notice that my account is restricted.</h3>
<p>This happens when an account has repeated unpaid or unclaimed orders, or has broken our <a href="/terms">Terms &amp; Conditions</a>. The notice in your account explains why. Message us on Facebook to resolve it.</p>

<h2>Still have a question?</h2>
<p>Tap the chat button to message us on Messenger, or reach us through our social media pages.</p>
`.trim();
