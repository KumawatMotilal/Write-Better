// Stable story and vocabulary indexes are part of existing player saves.
const Quest = (() => {
  const stories = [
    [
      "Café",
      "Order breakfast",
      "Mira · Barista",
      "You have ten minutes before your train. Order a drink and something to eat.",
      [
        [
          "Good morning! What can I get you?",
          "I’d like a cup of tea, please.",
          "I’m like a cup of tea, please.",
          "I’d like cup tea, please.",
          "Use “I’d like” to order politely. It means “I would like”.",
          "Start with a polite request.",
        ],
        [
          "Would you like milk in your tea?",
          "Just a little milk, please.",
          "Just a few milk, please.",
          "Just a little milks, please.",
          "Milk is uncountable, so use “a little”. Use “a few” for things you count, like biscuits.",
          "Can you count milk without a unit?",
        ],
        [
          "Anything to eat? We have fresh sandwiches.",
          "Could I have an egg sandwich?",
          "Could I have a egg sandwich?",
          "Could I has an egg sandwich?",
          "Egg starts with a vowel sound. Use “an” and keep “have” in its base form after “could”.",
          "Listen to the first sound in egg.",
        ],
        [
          "Is that for here or to go?",
          "To go, please. I have a train to catch.",
          "For here, please. I’ll take it with me.",
          "I’m going train, please.",
          "“To go” means you want to take your order away. “For here” means you’ll stay.",
          "You need to take breakfast with you.",
        ],
        [
          "That’s ₹120. How would you like to pay?",
          "Can I pay by card?",
          "Can I paid by card?",
          "How much does it cost?",
          "Use “can I” with the base verb “pay”. You already know the price.",
          "Ask about a payment method, not the price.",
        ],
      ],
    ],
    [
      "Station",
      "Catch the train",
      "Ravi · Station guide",
      "Your friend is waiting at Central. Find the next train and get a ticket.",
      [
        [
          "Where are you heading?",
          "I’m going to Central.",
          "I’m going at Central.",
          "I’m go to Central.",
          "Use “going to” for a destination. Use “at” when you are already there.",
          "You are travelling towards a place.",
        ],
        [
          "The next train leaves soon. What would you like to know?",
          "Which platform does it leave from?",
          "Which platform it leaves from?",
          "Which platform does it leaves from?",
          "In a present simple question, use “does” before “it” and the base verb “leave”.",
          "Only one verb needs the third-person ending.",
        ],
        [
          "Platform six. The train leaves at 9:15. It’s 9:05 now.",
          "Great, I have ten minutes.",
          "Great, I have fifteen minutes.",
          "Great, I had ten minute.",
          "9:15 is ten minutes after 9:05. Use the plural “minutes” after ten.",
          "Count from five past nine to quarter past nine.",
        ],
        [
          "Do you need a single or a return ticket?",
          "A single, please. I’m staying overnight and flying back.",
          "A return, please. I’m not coming back by train.",
          "A single, please. I need both train journeys.",
          "A single ticket covers one journey. A return covers the trip back as well.",
          "Choose a ticket that matches the travel plan in your reply.",
        ],
        [
          "Here’s your ticket. The stairs are on your left.",
          "Thanks! Is there a lift as well?",
          "Thanks! Are there a lift as well?",
          "Thanks! Is there lifts as well?",
          "Ask “Is there” about one lift. Ask “Are there” about several lifts.",
          "A lift is singular.",
        ],
      ],
    ],
    [
      "Office",
      "Join the team",
      "Sam · Team lead",
      "It’s your first day. Introduce yourself and share a clear update.",
      [
        [
          "Welcome! Can you introduce yourself?",
          "Hi, I’m Alex. I work on the website.",
          "Hi, myself Alex. I work on website.",
          "Hi, I Alex. I works on the website.",
          "Use “I’m” before your name and “I work” to describe your job.",
          "Start with “I am” or its short form.",
        ],
        [
          "What are you working on right now?",
          "I’m checking the login page.",
          "I checked it last week.",
          "I checking the login page.",
          "For an action happening now, use “I am” plus the verb ending in -ing.",
          "Right now tells you the action is in progress.",
        ],
        [
          "Did you find any issues yesterday?",
          "Yes, I found two bugs.",
          "Yes, I find two bugs yesterday.",
          "Yes, I found two bug.",
          "The past of “find” is “found”. Two needs a plural noun.",
          "Use a past verb and a plural noun.",
        ],
        [
          "Do you need anything from me?",
          "Could you send me the design file?",
          "Could you sent me the design file?",
          "Could you sending me design file?",
          "Use the base verb after “could”. “Could you send me…” is a polite request.",
          "Which verb form follows could?",
        ],
        [
          "When can I expect the update?",
          "I’ll send it by 4 pm today.",
          "I’ll sent it by 4 pm today.",
          "I send it yesterday.",
          "“I’ll” means “I will”. Follow it with “send”. “By 4 pm” gives a deadline.",
          "Choose a future promise with a deadline.",
        ],
      ],
    ],
    [
      "Market",
      "Pick up supplies",
      "Asha · Shopkeeper",
      "You are buying snacks for the team. Ask about prices, quantities and a receipt.",
      [
        [
          "Can I help you find anything?",
          "I’m looking for some apples.",
          "I’m looking some apples.",
          "I look forward apples.",
          "“Look for” means to search for something. Keep “for” before the thing you want.",
          "Which preposition goes with looking?",
        ],
        [
          "The red apples are on offer.",
          "How much are they?",
          "How many price are they?",
          "How much is they?",
          "Ask “how much” for a price. Apples are plural, so use “are they”.",
          "Ask about price, not quantity.",
        ],
        [
          "They’re ₹80 a kilo. How many kilos do you need?",
          "Two kilos, please.",
          "Two kilo, please.",
          "A little kilos, please.",
          "Kilos are countable. Use the plural when you ask for two.",
          "You need more than one kilo.",
        ],
        [
          "We have two bags. The blue one is ₹20 and the green one is ₹30.",
          "The blue one is cheaper than the green one.",
          "The green one is cheaper than the blue one.",
          "The blue one is more cheaper.",
          "Use “cheaper than” to compare prices. The ₹20 bag costs less.",
          "Look for the lower price.",
        ],
        [
          "Do you need anything else before you leave?",
          "Could I get a receipt, please?",
          "Could I getting a receipt, please?",
          "Could I get an receipt, please?",
          "Receipt begins with an r sound, so use “a receipt”. The p is silent.",
          "Choose the right article for receipt.",
        ],
      ],
    ],
    [
      "Rooftop",
      "Plan the evening",
      "Jo · Friend",
      "Your team is meeting after work. Help everyone agree on a time and place.",
      [
        [
          "Are you free this evening?",
          "Yes, I’m free after six.",
          "Yes, I free after six.",
          "Yes, I was free tomorrow.",
          "Free is an adjective. Put “am” or “’m” before it to describe yourself.",
          "An adjective needs a linking verb here.",
        ],
        [
          "Let’s meet on the roof. What time works for you?",
          "How about half past six?",
          "How about on half past six?",
          "How about yesterday?",
          "“How about” introduces a suggestion. Half past six means 6:30.",
          "Make a suggestion for this evening.",
        ],
        [
          "I’ll be ten minutes late. Is that OK?",
          "No problem. I’ll wait for you.",
          "No problem. I’ll wait you.",
          "No problem. I’ll waiting for you.",
          "Use “wait for” before a person. “I’ll” needs the base verb.",
          "Keep the preposition between wait and you.",
        ],
        [
          "It’s raining. Can we move indoors?",
          "Sure, let’s meet inside the café instead.",
          "Sure, let’s stay outside in the rain.",
          "Sure, lets meeting inside the café.",
          "“Let’s” means “let us”. Use a base verb to suggest a plan that fits the weather.",
          "Your friend wants shelter from the rain.",
        ],
        [
          "Thanks for organising everything. I had a great time!",
          "So did I! Let’s do it again soon.",
          "So do I yesterday!",
          "So am I! I had a great time too.",
          "“Had” is in the past, so reply “So did I” to agree about a past experience.",
          "Match the tense of “had”.",
        ],
      ],
    ],
  ];
  const words = [
    ["borrow", "take and return later", "Can I borrow your pen?"],
    ["lend", "give for a short time", "Could you lend me a charger?"],
    ["arrive", "reach a place", "We arrive at noon."],
    ["leave", "go away from a place", "We leave at six."],
    ["receipt", "proof of payment", "Keep the receipt for your records."],
    ["refund", "money given back", "I asked for a refund."],
    ["polite", "showing good manners", "It is polite to say thank you."],
    ["urgent", "needing action now", "Please read this urgent message."],
    ["confirm", "say that something is certain", "Can you confirm the date?"],
    ["postpone", "move to a later time", "We need to postpone the call."],
    ["deadline", "latest time to finish", "The deadline is Friday."],
    ["attach", "add a file to a message", "Please attach the invoice."],
    ["improve", "make something better", "Reading can improve your writing."],
    ["explain", "make an idea clear", "Can you explain this rule?"],
    ["reduce", "make something smaller", "We can reduce the cost."],
    ["increase", "make something larger", "Please increase the volume."],
    ["quiet", "making little noise", "The library is quiet."],
    ["early", "before the expected time", "I arrived ten minutes early."],
    ["nearby", "a short distance away", "There is a park nearby."],
    ["repair", "fix something broken", "Can you repair this screen?"],
    ["available", "free to use or meet", "Are you available tomorrow?"],
    ["reply", "answer a message", "Please reply by noon."],
    ["choose", "pick from options", "Choose your favourite colour."],
    ["remember", "keep in your mind", "I remember my first day."],
    ["invite", "ask someone to come", "Let’s invite Ravi to lunch."],
  ];
  function stars(hits) {
    return hits === 5 ? 3 : hits >= 3 ? 2 : hits ? 1 : 0;
  }
  function daily(date, missed, all) {
    let seed = 17;
    for (const c of date) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0;
    const picks = missed.filter((id) => all.includes(id)).slice(0, 2);
    const pool = all.filter((id) => !picks.includes(id));
    while (picks.length < 5 && pool.length) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const missing = pool.filter((id) => !picks.some((p) => p[0] === id[0]));
      const choices = missing.length ? missing : pool;
      const id = choices[seed % choices.length];
      picks.push(id);
      pool.splice(pool.indexOf(id), 1);
    }
    return picks;
  }
  return { stories, words, stars, daily };
})();
