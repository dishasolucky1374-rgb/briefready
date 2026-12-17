export type Sample = {
  label: string;
  text: string;
};

export const vagueSample: Sample = {
  label: "Very vague",
  text: "Build a modern website quickly with a payment system and admin dashboard.",
};

export const samples: Sample[] = [
  vagueSample,
  {
    label: "Conflicting wishes",
    text: "Build a minimal one-page website with a detailed blog, multiple landing pages, and a full online shop. Keep it very simple but include every feature.",
  },
  {
    label: "Detailed",
    text: "We need a website with a contact form and a blog. Include 5 pages. The client will provide all content. Use our existing brand guidelines. Launch by 15 June 2027. Done when the contact form emails the team and the client approves the design.",
  },
  {
    label: "Hinglish",
    text: "bhai ek website bana do for my shop, jaldi chahiye, payment bhi lagana hai",
  },
  {
    label: "Online shop",
    text: "I need an online shop to sell my handmade soaps with a payment system.",
  },
  {
    label: "NGO",
    text: "We are an NGO and need a website to accept donations.",
  },
];
