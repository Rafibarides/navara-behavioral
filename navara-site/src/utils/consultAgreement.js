// Wording of the one-time consultation agreement. Change the version date whenever the wording changes:
// it is sent with every signed form, so each record shows exactly what the parent agreed to.
export const AGREEMENT_VERSION = 'December 30, 2026, third version';
export const CONSULT_BOOKING_URL = 'https://calendly.com/nisan-navarabehavioralgroup/behavioral-consultation';

// States where the consultation can be offered. Keep in step with active licenses.
export const CONSULT_STATES = ['New Jersey', 'New York', 'Missouri', 'Kansas', 'Texas', 'Iowa'];

export const SIGNED_STATEMENT =
  "I'm this child's parent or legal guardian, and I have the legal right to make decisions for them. I read the consultation agreement, the phone and video notice, and the privacy notice, and I agree to them. I also agree to sign electronically, and that my typed name is legally the same as my handwritten signature.";

// Printed under the signature on the PDF. It is only true because the signer agrees to it above.
export const E_SIGN_CERTIFICATE =
  'This document was signed electronically. Each signer consented to conduct this transaction electronically and agreed that their electronic signature is the legal equivalent of a handwritten signature under the federal Electronic Signatures in Global and National Commerce Act (E-SIGN, 15 U.S.C. § 7001). This certificate is part of the permanent record.';

export const AGREEMENT = [
  {
    title: "Who you're meeting with",
    intro:
      'David Nisan Fetman, M.A., MSCP, BCBA. Licensed Applied Behavior Analyst, New Jersey license 15BC00418800. Navara Behavioral Group, 1594 Lakewood Road, Unit 6, Toms River, NJ 08755. Phone 877-762-8272. In this agreement, "I" means David Nisan Fetman.',
    items: [],
  },
  {
    title: 'What this consultation is',
    intro:
      "This is one 45-minute conversation about your child's behavior. I'll listen, ask questions, and give you my professional opinion and practical ideas to try.",
    items: [
      ["What it isn't", "It's not a diagnosis, medical advice, therapy, a formal behavior assessment or a written behavior plan. I'm going by what you tell me, and I haven't observed your child."],
      ['How it can help, and the risks', "You may leave with a clearer picture and next steps. Some ideas may not fit your child. Sometimes a behavior gets worse before it gets better when you change how you respond. If something feels unsafe, stop and call me. I can't guarantee a result."],
      ['Your part', "Please tell me what's really going on, including anything about safety. You decide what to try at home."],
      ['Your choice', 'Ask me anything, say no to any suggestion, or end the call at any time.'],
      ['After the call', "This is a one-time consultation, so it doesn't start ongoing services. You can reach me for at least 72 hours with questions about what we discussed. If your child needs something I don't provide, I'll tell you and help you find the right person."],
      ['Who can agree', 'If someone else shares the right to make decisions for this child, or a court order applies, please tell me before the call.'],
      ['The rules I follow', "I follow the Behavior Analyst Certification Board's Ethics Code and New Jersey's rules for behavior analysts."],
      ['If you have a concern', 'Please tell me first if you can. You can also contact the New Jersey State Board of Applied Behavior Analyst Examiners at P.O. Box 47058, Newark, NJ 07101 or 973-273-8070, or the Behavior Analyst Certification Board at bacb.com.'],
    ],
  },
  {
    title: 'Fee and cancellation',
    items: [
      ['Fee', "$150 for the 45-minute consultation, paid when you book. That's the full cost."],
      ['Insurance', "This is private pay. I don't bill insurance for it."],
      ['If you need to cancel', 'Cancel or reschedule at least 24 hours ahead for a full refund. After that, or if you miss the call, the fee may not be refunded. In an emergency, just tell me.'],
      ['If I need to cancel', 'You can pick a new time or get a full refund.'],
    ],
  },
  {
    title: 'Phone and video notice',
    items: [
      ['The good part', 'You can talk from home, with no travel and no sitter.'],
      ['The risks', "A call can drop or be hard to hear. I can't see everything that's happening in your home. There's a small chance someone else could overhear a call or see an email."],
      ['Please', "Pick a private spot, tell me who else can hear us, and don't talk while driving."],
      ['Recording', 'Neither of us will record the call unless we both agree in writing.'],
      ['If we get cut off', "I'll call you back at the number you gave me. If we can't reconnect, call 877-762-8272 and we'll finish or reschedule at no cost."],
      ["If a call isn't enough", "If I can't get what I need this way, I'll tell you before we finish and suggest in-person help."],
    ],
  },
  {
    title: 'Privacy notice',
    intro: 'What you tell me stays private. This notice explains how your information may be used and shared, and how you can see it.',
    items: [
      ['What I keep', 'This form, the internet (IP) address it was sent from, my notes from our call, and your booking and payment records. The IP address helps show that the form came from you. I keep all of this for seven years, or until your child turns 25, whichever is later.'],
      ['How I use it', 'For our consultation, for payment, and to run the practice.'],
      ['When I may share it without asking you', 'If I suspect a child is being abused or neglected, which I must report. If someone is in serious and immediate danger. If a court, my licensing board or another law requires it. The companies that run my website form, booking, payment, email and records also handle some of it for me.'],
      ['When I need your written permission', 'To share with a school, doctor, relative or anyone else, or to use your story. You can take it back in writing anytime. I never sell your information.'],
      ['Your rights', "You can get a copy of your record within 30 days of asking in writing. You can ask me to correct it, to limit what I share, or to tell you who I've shared it with."],
      ['What I must do', 'Protect your information, follow this notice, and tell you promptly if it gets out.'],
      ['Questions or complaints', 'Contact me at nisan@navarabehavioralgroup.com or 877-762-8272. You can also complain to the U.S. Department of Health and Human Services. I will never hold it against you.'],
    ],
  },
  {
    title: 'Signing electronically',
    items: [
      ['What it means', 'You agree to do this on screen instead of on paper. Typing your name and sending the form counts the same as signing by hand.'],
      ['If you want paper', "You don't have to sign this way. Ask me and I'll send you paper to sign instead. You can also ask for a paper copy of what you signed. There's no charge for either."],
      ['Your copy', 'You can download a PDF of what you signed as soon as you send it. You need a phone or computer that opens PDF files.'],
      ['If you change your mind', "Tell me anytime and I'll use paper from then on. What you already signed still counts."],
    ],
  },
];

export const agreementAsText = () =>
  AGREEMENT.map(({ title, intro, items }) =>
    [title.toUpperCase(), intro, ...items.map(([label, text]) => `- ${label}: ${text}`)].filter(Boolean).join('\n')
  ).join('\n\n');
