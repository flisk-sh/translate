// The phrasebook on the home page: everyday English phrases, grouped. Each one is a link that translates it into the
// language picked on the page (/?q=<phrase>&to=<code>), so adding a phrase here is all it takes: no model call is made
// until a visitor clicks it, and the answer is then cached 24 hours like any other translation.
// Keep every phrase short (well under the 2000-character cap), plain English, one sentence.
export const PHRASES = [
  { id: 'greetings', title: 'Greetings', items: ['Hello, how are you?', 'Good morning', 'Good evening', 'Thank you very much', 'Nice to meet you', 'Goodbye, see you soon'] },
  { id: 'travel', title: 'Travel', items: ['Where is the train station?', 'One ticket, please', 'What time does the bus leave?', 'I have a reservation', 'Does this go to the city centre?', 'Where can I change money?'] },
  { id: 'food', title: 'Food and drink', items: ['A table for two, please', 'The menu, please', 'I am vegetarian', 'Water, please', 'Is there any meat in this?', 'The bill, please'] },
  { id: 'getting-around', title: 'Getting around', items: ['Where is the toilet?', 'How do I get to the hotel?', 'Turn left, then go straight', 'Is it far from here?', 'Can you show me on the map?', 'Please stop here'] },
  { id: 'emergencies', title: 'Emergencies', items: ['Help!', 'I need a doctor', 'Call the police, please', 'I am lost', 'I have lost my passport', 'Where is the nearest pharmacy?'] },
  { id: 'shopping', title: 'Shopping', items: ['How much does this cost?', 'Do you accept cards?', 'Can I try this on?', 'Do you have a smaller size?', 'It is too expensive', 'I am just looking, thank you'] },
  { id: 'numbers', title: 'Numbers', items: ['One, two, three', 'Four, five, six', 'Seven, eight, nine, ten', 'Twenty', 'One hundred', 'One thousand'] },
  { id: 'small-talk', title: 'Small talk', items: ['What is your name?', 'Where are you from?', 'Do you speak English?', 'I do not understand', 'Can you speak more slowly?', 'The weather is lovely today'] },
];

// The link a phrase opens: the phrase is URL-encoded, the target is a language code from the list.
export const phraseUrl = (phrase, to) => `/?q=${encodeURIComponent(phrase)}&to=${to}`;
