/* Aura · content.js
   Fixed content: Learn cards, books and the article, calming exercises, journal prompts, story tags, sample Wall posts, and the crisis-language check. */

const CARDS = [
  {
    id: "attach",
    topic: "attach",
    strong: true,
    match:
      /clingy|cling|pull away|push (them|people) away|abandon|left me|leave me|attach|छोड़ दे|छोड़ देगा|छोड़ देगी/i,
    en: {
      t: "Why some of us hold on tight and some of us pull away",
      b: "Babies learn from their earliest caregivers whether closeness is safe. Researchers later found similar patterns in adult relationships: some people worry about being left, others get uncomfortable when things get too close. These are learned ways of staying safe, not fixed personality, and they can shift through safe relationships.",
      p: "When someone gets close, do you tend to hold on tighter or step back?",
    },
    hi: {
      t: "क्यों कुछ लोग कसकर पकड़ते हैं और कुछ दूर हो जाते हैं",
      b: "बच्चे अपने शुरुआती देखभाल करने वालों से सीखते हैं कि नज़दीकी सुरक्षित है या नहीं। बाद में शोधकर्ताओं ने बड़ों के रिश्तों में भी ऐसे ही पैटर्न पाए: कुछ लोगों को छोड़ दिए जाने की चिंता रहती है, कुछ को ज़्यादा नज़दीकी असहज लगती है। ये सुरक्षित रहने के सीखे हुए तरीके हैं, स्थायी स्वभाव नहीं, और सुरक्षित रिश्तों से बदल सकते हैं।",
      p: "जब कोई करीब आता है, तो क्या आप और कसकर पकड़ते हैं या पीछे हट जाते हैं?",
    },
    src: "Ainsworth et al. (1978), Patterns of Attachment · Hazan & Shaver (1987), Journal of Personality and Social Psychology",
  },
  {
    id: "ace",
    topic: "child",
    strong: true,
    match: /childhood|growing up|when i was (a kid|little|young)|बचपन|जब मैं छोटा|जब मैं छोटी/i,
    en: {
      t: "Childhood experiences echo into adult health",
      b: "A large study of adults found that difficult childhood experiences, like abuse, neglect, or a parent struggling with addiction, were common and linked to more physical and mental health problems later. It describes risk across many people, not anyone's fate. Safe relationships and support later in life make a real difference.",
      p: "What did you need as a child that you didn't always get?",
    },
    hi: {
      t: "बचपन के अनुभव बड़े होने पर भी असर डालते हैं",
      b: "बड़ों पर हुए एक बड़े अध्ययन में पाया गया कि बचपन के कठिन अनुभव — जैसे दुर्व्यवहार, उपेक्षा, या किसी माता-पिता की नशे की लत — आम थे और बाद में शारीरिक और मानसिक स्वास्थ्य की ज़्यादा समस्याओं से जुड़े थे। यह बहुत से लोगों में जोखिम बताता है, किसी की किस्मत नहीं। बाद के जीवन में सुरक्षित रिश्ते और सहारा सच में फ़र्क डालते हैं।",
      p: "बचपन में आपको किस चीज़ की ज़रूरत थी जो हमेशा नहीं मिली?",
    },
    src: "Felitti et al. (1998), American Journal of Preventive Medicine",
  },
  {
    id: "rum",
    topic: "mood",
    strong: true,
    match:
      /keep thinking|overthink|can'?t stop thinking|again and again|over and over|why me|बार-बार|सोचता रहता|सोचती रहती/i,
    en: {
      t: "Going over it again and again isn't the same as solving it",
      b: 'Rumination means circling the same painful thoughts and asking "why" over and over. Research links it to low mood that lasts longer and runs deeper. It feels like problem-solving, but usually isn\'t. Noticing the loop is the first step out of it.',
      p: "Is there a thought you keep coming back to? What would it be like to set it down for ten minutes?",
    },
    hi: {
      t: "बार-बार सोचना, हल ढूँढना नहीं है",
      b: 'रूमिनेशन का मतलब है एक ही दुखद विचार के चारों ओर घूमते रहना और बार-बार "क्यों" पूछना। शोध इसे लंबे और गहरे उदासी के दौर से जोड़ता है। यह हल ढूँढने जैसा लगता है, पर अक्सर होता नहीं। इस चक्र को पहचानना बाहर निकलने का पहला कदम है।',
      p: "क्या कोई विचार है जिस पर आप बार-बार लौटते हैं? उसे दस मिनट के लिए रख देना कैसा लगेगा?",
    },
    src: "Nolen-Hoeksema (2000), Journal of Abnormal Psychology",
  },
  {
    id: "lonely",
    topic: "lonely",
    strong: true,
    match: /lonely|alone|no one|nobody|अकेल|कोई नहीं/i,
    en: {
      t: "Loneliness affects the body, not just the mood",
      b: "A review combining many studies found that weaker social connection is linked to a higher risk of dying earlier, on a scale comparable to well-known health risks. Loneliness works like hunger: a signal that we need connection. It isn't a personal failing.",
      p: "Who is one person you could send a small message to today?",
    },
    hi: {
      t: "अकेलापन सिर्फ़ मन पर नहीं, शरीर पर भी असर डालता है",
      b: "कई अध्ययनों को मिलाकर की गई एक समीक्षा में पाया गया कि कमज़ोर सामाजिक जुड़ाव जल्दी मृत्यु के बढ़े हुए जोखिम से जुड़ा है, जो जाने-माने स्वास्थ्य जोखिमों जितना है। अकेलापन भूख की तरह एक संकेत है कि हमें जुड़ाव चाहिए। यह आपकी कमी नहीं है।",
      p: "आज आप किस एक इंसान को छोटा-सा मैसेज भेज सकते हैं?",
    },
    src: "Holt-Lunstad, Smith & Layton (2010), PLoS Medicine",
  },
  {
    id: "label",
    topic: "mood",
    strong: false,
    match: /numb|don'?t know what i feel|can'?t explain|पता नहीं क्या महसूस/i,
    en: {
      t: "Naming a feeling can soften it",
      b: 'In brain-imaging studies, putting feelings into words was linked to lower activity in the amygdala, a part of the brain involved in threat responses. Saying "I feel ashamed" or "I feel scared" can take a little of the edge off. That\'s part of why journaling helps.',
      p: "Finish this with one exact word: right now I feel…",
    },
    hi: {
      t: "भावना को नाम देने से वह हल्की हो सकती है",
      b: 'दिमाग की इमेजिंग वाले अध्ययनों में, भावनाओं को शब्दों में कहने पर एमिग्डाला — खतरे पर प्रतिक्रिया देने वाला हिस्सा — कम सक्रिय दिखा। "मुझे शर्म आ रही है" या "मुझे डर लग रहा है" कहना थोड़ा सुकून दे सकता है। डायरी लिखने से मदद मिलने की यह एक वजह है।',
      p: "एक सटीक शब्द से पूरा कीजिए: अभी मैं महसूस कर रहा/रही हूँ…",
    },
    src: "Lieberman et al. (2007), Psychological Science",
  },
  {
    id: "vent",
    topic: "anger",
    strong: true,
    match: /angry|anger|shout|yell|snapped|rage|furious|गुस्स|चिल्ला/i,
    en: {
      t: "Letting anger out can keep it going",
      b: 'The idea that you should "let it all out" by shouting or hitting a pillow is popular, but experiments found venting tended to keep anger alive rather than release it. Calming down, doing something else, or stepping away worked better. That\'s the idea behind your pause plan.',
      p: "What usually happens to your anger after you let it out?",
    },
    hi: {
      t: "गुस्सा निकालने से वह बना रह सकता है",
      b: 'यह मानना आम है कि चिल्लाकर या तकिया मारकर गुस्सा "निकाल" देना चाहिए, पर प्रयोगों में पाया गया कि ऐसा करने से गुस्सा कम होने के बजाय बना रहा। शांत होना, कुछ और करना, या वहाँ से हटना ज़्यादा काम आया। आपके पॉज़ प्लान के पीछे यही सोच है।',
      p: "गुस्सा निकालने के बाद आमतौर पर आपके गुस्से का क्या होता है?",
    },
    src: "Bushman (2002), Personality and Social Psychology Bulletin",
  },
  {
    id: "selfcomp",
    topic: "self",
    strong: false,
    match: /hate myself|my fault|i'?m stupid|i'?m a failure|useless|खुद से नफ़रत|मेरी गलती|मैं बेकार/i,
    en: {
      t: "Being kind to yourself isn't letting yourself off the hook",
      b: "Self-compassion means treating yourself the way you'd treat a friend who's struggling. Research links it to more resilience and, surprisingly, to more willingness to own mistakes, because admitting them hurts less.",
      p: "What would you say to a friend who did what you're blaming yourself for?",
    },
    hi: {
      t: "खुद पर दया करना, ज़िम्मेदारी से बचना नहीं है",
      b: "सेल्फ़-कम्पैशन का मतलब है खुद के साथ वैसा बर्ताव करना जैसा आप मुश्किल में पड़े किसी दोस्त के साथ करते। शोध इसे ज़्यादा मज़बूती से जोड़ता है, और हैरानी की बात है कि गलतियाँ मानने की ज़्यादा तैयारी से भी, क्योंकि उन्हें मानना कम चुभता है।",
      p: "अगर किसी दोस्त ने वही किया होता जिसके लिए आप खुद को दोष दे रहे हैं, तो आप उससे क्या कहते?",
    },
    src: "Neff (2003), Self and Identity",
  },
  {
    id: "breath",
    topic: "body",
    strong: false,
    match: /panic|can'?t breathe|heart racing|घबराहट|दिल तेज़/i,
    en: {
      t: "Why slow breathing calms you down",
      b: "Breathing slowly, around six breaths a minute with long out-breaths, is linked to more activity in the calming branch of the nervous system and to lower anxiety. That's why Aura's Breathe exercise has a longer exhale.",
      p: "Where in your body do you notice stress first?",
    },
    hi: {
      t: "धीमी साँस से शांति क्यों मिलती है",
      b: "धीरे साँस लेना — लगभग छह साँसें प्रति मिनट, लंबी साँस छोड़ते हुए — तंत्रिका तंत्र के शांत करने वाले हिस्से की ज़्यादा सक्रियता और कम चिंता से जुड़ा है। इसीलिए Aura की साँस वाली एक्सरसाइज़ में साँस छोड़ना लंबा है।",
      p: "तनाव सबसे पहले शरीर में कहाँ महसूस होता है?",
    },
    src: "Zaccaro et al. (2018), Frontiers in Human Neuroscience",
  },
  {
    id: "conflict",
    topic: "rel",
    strong: true,
    match: /fight|argue|argument|quarrel|झगड़|बहस/i,
    en: {
      t: "In arguments, how you fight matters more than whether you fight",
      b: "Watching couples argue in the lab, researcher John Gottman found four patterns that predicted trouble: criticism, contempt, defensiveness and stonewalling. Contempt, like mocking, eye-rolling or acting superior, was the strongest warning sign. Disagreeing itself wasn't the problem.",
      p: "In your last argument, which of these showed up, from either side?",
    },
    hi: {
      t: "बहस में, बहस होना नहीं, उसका तरीका ज़्यादा मायने रखता है",
      b: "लैब में जोड़ों की बहस देखकर शोधकर्ता जॉन गॉटमैन ने चार पैटर्न पाए जो मुश्किल का संकेत थे: आलोचना, तिरस्कार, बचाव और चुप्पी साध लेना। तिरस्कार — जैसे मज़ाक उड़ाना, आँखें घुमाना या खुद को बड़ा दिखाना — सबसे बड़ा चेतावनी संकेत था। असहमति अपने आप में समस्या नहीं थी।",
      p: "आपकी पिछली बहस में, किसी भी तरफ़ से, इनमें से क्या दिखा?",
    },
    src: "Gottman (1994), What Predicts Divorce?",
  },
];
const TOPICS = {
  en: {
    attach: "Attachment",
    child: "Childhood",
    mood: "Mood and thoughts",
    lonely: "Loneliness",
    anger: "Anger",
    self: "Self-kindness",
    body: "Body and nervous system",
    rel: "Relationships",
  },
  hi: {
    attach: "लगाव",
    child: "बचपन",
    mood: "मन और विचार",
    lonely: "अकेलापन",
    anger: "गुस्सा",
    self: "खुद पर दया",
    body: "शरीर और तंत्रिका तंत्र",
    rel: "रिश्ते",
  },
};
const BOOKS = [
  {
    t: "Attachment in Adulthood",
    a: "Mario Mikulincer and Phillip R. Shaver",
    en: "The research behind adult attachment, written by two of the scientists who built the field. Dense, but the most thorough account there is.",
    hi: "बड़ों में लगाव पर शोध, इस क्षेत्र को बनाने वाले दो वैज्ञानिकों द्वारा। भारी है, पर सबसे पूरी जानकारी देती है।",
  },
  {
    t: "Self-Compassion",
    a: "Kristin Neff",
    en: "From the researcher who first measured self-compassion, with practical exercises alongside the science.",
    hi: "सेल्फ़-कम्पैशन को सबसे पहले मापने वाली शोधकर्ता की किताब, विज्ञान के साथ व्यावहारिक अभ्यास भी।",
  },
  {
    t: "Feeling Good",
    a: "David D. Burns",
    en: "A classic cognitive behavioural therapy (CBT) workbook. Studies of reading it found it helped many people with mild to moderate depression.",
    hi: "कॉग्निटिव बिहेवियरल थेरेपी (CBT) की एक क्लासिक किताब। अध्ययनों में इसे पढ़ने से हल्के से मध्यम अवसाद वाले कई लोगों को मदद मिली।",
  },
  {
    t: "Loneliness: Human Nature and the Need for Social Connection",
    a: "John T. Cacioppo and William Patrick",
    en: "A leading loneliness researcher explains what loneliness does to the mind and body, and why it's a signal rather than a flaw.",
    hi: "अकेलेपन के एक प्रमुख शोधकर्ता बताते हैं कि यह मन और शरीर पर क्या असर डालता है, और क्यों यह कमी नहीं, एक संकेत है।",
  },
  {
    t: "The Seven Principles for Making Marriage Work",
    a: "John M. Gottman and Nan Silver",
    en: "Decades of lab research on couples, turned into practical habits for any close relationship, not only marriage.",
    hi: "जोड़ों पर दशकों के शोध को व्यावहारिक आदतों में बदला गया है, जो सिर्फ़ शादी नहीं, किसी भी करीबी रिश्ते में काम आती हैं।",
  },
];
const ARTICLE = {
  id: "writing",
  t: "Why writing about pain can help",
  time: "5 min",
  body: [
    [
      "p",
      "Most of us were taught to keep painful things to ourselves. Research on writing suggests that putting them on paper, privately, can help. Not because writing fixes anything, but because of what it does to how we hold the experience.",
    ],
    ["h", "What the studies did"],
    [
      "p",
      "In the 1980s, psychologist James Pennebaker asked students to write for about 15 minutes a day, over a few days, about either a deeply upsetting experience or something neutral. The students who wrote about their deepest thoughts and feelings went on to visit the health centre less in the following months than those who wrote about neutral topics. Many studies since have tested versions of this, with mixed but often positive results.",
    ],
    ["fig", ""],
    ["h", "Why it might work"],
    [
      "p",
      "One idea is that turning a jumble of feelings into words forces us to give them a shape: a beginning, a middle, and some sense of meaning. Brain-imaging research on naming feelings points the same way. Putting a feeling into words was linked to lower activity in brain areas involved in threat.",
    ],
    ["h", "What to keep in mind"],
    [
      "ul",
      [
        "Writing about pain can feel worse for a short while before it feels better. That's common.",
        "It works best when you write about feelings and meaning, not only what happened.",
        "If writing makes you feel much worse, or brings up memories you can't handle alone, stop. That's a sign to talk to someone trained.",
      ],
    ],
    ["h", "Try it in Aura"],
    [
      "p",
      "Write for 15 minutes about something that still weighs on you. Write about what happened, how it felt, and what it means to you now. You never have to share it.",
    ],
  ],
  src: [
    "Pennebaker & Beall (1986), Journal of Abnormal Psychology",
    "Lieberman et al. (2007), Psychological Science",
  ],
};
const ARTICLE_FIG = `<svg viewBox="0 0 340 120" role="img" aria-label="Feelings become words, words become a story, the story gains meaning" style="width:100%;height:auto">
<g font-family="Figtree,Mukta,sans-serif" font-size="13" text-anchor="middle">
<rect x="4" y="34" width="92" height="52" rx="12" fill="var(--teal-bg)"/><text x="50" y="58" fill="var(--teal)" font-weight="600">Jumbled</text><text x="50" y="74" fill="var(--teal)">feelings</text>
<rect x="124" y="34" width="92" height="52" rx="12" fill="var(--teal-bg)"/><text x="170" y="58" fill="var(--teal)" font-weight="600">Words</text><text x="170" y="74" fill="var(--teal)">and a story</text>
<rect x="244" y="34" width="92" height="52" rx="12" fill="var(--coral-bg)"/><text x="290" y="58" fill="var(--coral)" font-weight="600">Meaning</text><text x="290" y="74" fill="var(--coral)">and distance</text>
<path d="M98 60h22M218 60h22" stroke="var(--soft)" stroke-width="2" fill="none"/><path d="M114 54l7 6-7 6M234 54l7 6-7 6" stroke="var(--soft)" stroke-width="2" fill="none"/>
</g></svg>`;

const EX_CATS = {
  en: { breath: "Breathing", body: "Body and senses", image: "Imagery", mind: "Thinking" },
  hi: { breath: "साँस", body: "शरीर और इंद्रियाँ", image: "कल्पना", mind: "सोच" },
};
const EX = {
  breathe: {
    cat: "breath",
    en: {
      n: "Long-exhale breath",
      d: "In for 4, out for 6. The longer out-breath helps the body settle.",
    },
    hi: { n: "लंबी साँस छोड़ना", d: "4 तक साँस अंदर, 6 तक बाहर। लंबी साँस छोड़ने से शरीर शांत होता है।" },
  },
  box: {
    cat: "breath",
    en: { n: "Box breathing", d: "In, hold, out, hold — 4 counts each, like tracing a square." },
    hi: { n: "बॉक्स ब्रीदिंग", d: "अंदर, रोकें, बाहर, रोकें — हर एक 4 गिनती, जैसे एक चौकोर बनाना।" },
  },
  sigh: {
    cat: "breath",
    en: {
      n: "The double sigh",
      d: "Two short breaths in through the nose, one long slow breath out.",
    },
    hi: { n: "डबल आह", d: "नाक से दो छोटी साँसें अंदर, फिर एक लंबी धीमी साँस बाहर।" },
  },
  ground: {
    cat: "body",
    en: { n: "5-4-3-2-1", d: "Notice things you can see, touch, hear, smell and taste." },
    hi: { n: "5-4-3-2-1", d: "जो देख, छू, सुन, सूँघ और चख सकते हैं, उन पर ध्यान दें।" },
  },
  pmr: {
    cat: "body",
    en: {
      n: "Tense and release",
      d: "Squeeze one part of your body, then let it go. No imagination needed.",
      steps: [
        ["Make tight fists with both hands. Hold…", 7],
        ["Now let go. Notice how your hands feel different.", 9],
        ["Lift your shoulders up to your ears. Hold…", 7],
        ["Drop them. Let them stay heavy.", 9],
        ["Scrunch up your face, eyes and jaw. Hold…", 7],
        ["Let it all soften.", 9],
        ["Tighten your stomach. Hold…", 7],
        ["Release, and breathe out slowly.", 9],
        ["Press your feet into the floor and tighten your legs. Hold…", 7],
        ["Let go. Notice your whole body a little heavier, a little looser.", 10],
      ],
    },
    hi: {
      n: "कसें और ढीला छोड़ें",
      d: "शरीर के एक हिस्से को कसें, फिर ढीला छोड़ दें। कल्पना की ज़रूरत नहीं।",
      steps: [
        ["दोनों हाथों की कसकर मुट्ठी बनाइए। रोकिए…", 7],
        ["अब छोड़ दीजिए। महसूस कीजिए कि हाथ कितने अलग लग रहे हैं।", 9],
        ["कंधों को कानों तक उठाइए। रोकिए…", 7],
        ["नीचे गिरा दीजिए। उन्हें भारी रहने दीजिए।", 9],
        ["चेहरा, आँखें और जबड़ा सिकोड़िए। रोकिए…", 7],
        ["सब कुछ ढीला छोड़ दीजिए।", 9],
        ["पेट को कसिए। रोकिए…", 7],
        ["छोड़िए, और धीरे से साँस बाहर निकालिए।", 9],
        ["पैरों को ज़मीन पर दबाइए और टाँगें कसिए। रोकिए…", 7],
        ["छोड़ दीजिए। पूरा शरीर थोड़ा भारी, थोड़ा ढीला महसूस कीजिए।", 10],
      ],
    },
  },
  butterfly: {
    cat: "body",
    en: {
      n: "Butterfly hug",
      d: "Cross your arms and tap slowly, left and right. Steady and soothing.",
    },
    hi: { n: "बटरफ़्लाई हग", d: "हाथों को क्रॉस करके धीरे-धीरे बाएँ और दाएँ थपथपाइए। स्थिर और सुकून देने वाला।" },
  },
  heart: {
    cat: "body",
    en: {
      n: "Hand on heart",
      d: "Gentle touch and a few kind words to yourself.",
      steps: [
        ["Place one hand on your chest, over your heart.", 8],
        ["Feel the warmth of your hand. Notice your chest rise and fall.", 10],
        ["Breathe in slowly… and out slowly.", 10],
        ["Say quietly, in your head: this is hard right now.", 8],
        ["And: I'm here with myself.", 8],
        ["Stay here for a few more breaths.", 12],
      ],
    },
    hi: {
      n: "दिल पर हाथ",
      d: "हल्का स्पर्श और खुद से कुछ प्यार भरे शब्द।",
      steps: [
        ["एक हाथ अपनी छाती पर, दिल के ऊपर रखिए।", 8],
        ["हाथ की गर्माहट महसूस कीजिए। छाती का उठना और गिरना देखिए।", 10],
        ["धीरे से साँस अंदर… और धीरे से बाहर।", 10],
        ["मन में धीरे से कहिए: अभी यह मुश्किल है।", 8],
        ["और: मैं अपने साथ हूँ।", 8],
        ["कुछ और साँसों तक ऐसे ही रहिए।", 12],
      ],
    },
  },
  orient: {
    cat: "body",
    en: {
      n: "Look around slowly",
      d: "Let your eyes tell your body where you are, and that it's safe.",
      steps: [
        ["Slowly turn your head to the left. Let your eyes rest on whatever they find.", 10],
        ["Now slowly to the right.", 10],
        ["Find five different colours around you.", 14],
        ["Find something that's round.", 10],
        ["Find something soft.", 10],
        ["Notice: you're here, in this room, right now.", 10],
      ],
    },
    hi: {
      n: "धीरे से चारों ओर देखें",
      d: "आँखों को शरीर को बताने दें कि आप कहाँ हैं, और यहाँ सुरक्षित है।",
      steps: [
        ["धीरे से सिर बाईं ओर घुमाइए। आँखें जहाँ रुकें, वहाँ रुकने दीजिए।", 10],
        ["अब धीरे से दाईं ओर।", 10],
        ["अपने आस-पास पाँच अलग रंग खोजिए।", 14],
        ["कोई गोल चीज़ खोजिए।", 10],
        ["कोई नरम चीज़ खोजिए।", 10],
        ["महसूस कीजिए: आप यहाँ हैं, इसी कमरे में, अभी।", 10],
      ],
    },
  },
  leaves: {
    cat: "image",
    scene: "leaves",
    en: {
      n: "Leaves on a stream",
      d: "Thoughts float away on leaves, instead of being locked up.",
      steps: [
        ["Imagine sitting beside a slow stream. Leaves drift past on the water.", 12],
        ["When a thought comes, place it on a leaf.", 12],
        ["Watch it float away. You don't have to push it.", 14],
        ["If the same thought comes back, that's okay. Put it on another leaf.", 14],
        ["Keep noticing thoughts and letting them float by.", 20],
        ["Slowly come back to the room around you.", 10],
      ],
    },
    hi: {
      n: "धारा पर पत्ते",
      d: "विचार पत्तों पर बहकर दूर चले जाते हैं, उन्हें बंद नहीं करना पड़ता।",
      steps: [
        ["कल्पना कीजिए कि आप एक धीमी धारा के किनारे बैठे हैं। पानी पर पत्ते बह रहे हैं।", 12],
        ["जब कोई विचार आए, उसे एक पत्ते पर रख दीजिए।", 12],
        ["उसे बहते हुए देखिए। उसे धकेलना नहीं है।", 14],
        ["अगर वही विचार लौट आए, कोई बात नहीं। उसे दूसरे पत्ते पर रख दीजिए।", 14],
        ["विचारों को देखते रहिए और बहने दीजिए।", 20],
        ["धीरे-धीरे अपने कमरे में लौट आइए।", 10],
      ],
    },
  },
  safe: {
    cat: "image",
    scene: "drift",
    en: {
      n: "A calm place",
      d: "Picture a place, real or imagined, where you feel at ease.",
      steps: [
        ["Think of a place where you feel calm. It can be real or made up.", 12],
        ["What can you see there? Notice the colours and the light.", 12],
        ["What can you hear?", 10],
        ["What's the air like? Warm, cool, fresh?", 10],
        ["Give this place a word you can remember it by.", 10],
        ["You can come back here whenever you need to.", 10],
      ],
    },
    hi: {
      n: "एक शांत जगह",
      d: "किसी असली या काल्पनिक जगह की कल्पना करें जहाँ आप सहज हों।",
      steps: [
        ["ऐसी जगह के बारे में सोचिए जहाँ आप शांत महसूस करते हैं। असली या काल्पनिक।", 12],
        ["वहाँ क्या दिखता है? रंग और रोशनी पर ध्यान दीजिए।", 12],
        ["वहाँ क्या सुनाई देता है?", 10],
        ["हवा कैसी है? गर्म, ठंडी, ताज़ा?", 10],
        ["इस जगह को एक शब्द दीजिए जिससे आप इसे याद रख सकें।", 10],
        ["जब भी ज़रूरत हो, आप यहाँ लौट सकते हैं।", 10],
      ],
    },
  },
  watch: {
    cat: "image",
    en: { n: "Just watch", d: "A slow moving scene and gentle words. Nothing to do." },
    hi: { n: "बस देखिए", d: "धीमा चलता दृश्य और कोमल शब्द। कुछ करने की ज़रूरत नहीं।" },
  },
  count: {
    cat: "mind",
    en: { n: "Count back by 7", d: "Gives a racing mind one simple task to hold onto." },
    hi: { n: "7-7 करके उल्टा गिनें", d: "दौड़ते मन को पकड़ने के लिए एक आसान काम।" },
  },
  worry: {
    cat: "mind",
    en: { n: "Worry later", d: "Write the worry down and choose a time to come back to it." },
    hi: { n: "चिंता बाद में", d: "चिंता लिखिए और उस पर लौटने का समय चुनिए।" },
  },
};

const PROMPTS = {
  en: [
    "What's weighing on you most right now?",
    "What's the story you're telling yourself about this? Is there another way to read it?",
    "What's one small thing that felt okay today?",
    "What would you say to a friend who wrote this?",
    "Where did you feel it in your body today?",
    "What do you need right now that you're not getting?",
  ],
  hi: [
    "अभी सबसे ज़्यादा किस बात का बोझ है?",
    "इस बारे में आप खुद को कौन-सी कहानी सुना रहे हैं? क्या इसे किसी और तरह भी देखा जा सकता है?",
    "आज कौन-सी एक छोटी चीज़ ठीक लगी?",
    "अगर किसी दोस्त ने यह लिखा होता, तो आप उससे क्या कहते?",
    "आज यह भावना शरीर में कहाँ महसूस हुई?",
    "अभी आपको किस चीज़ की ज़रूरत है जो नहीं मिल रही?",
  ],
};
const TAGS = {
  en: [
    "Family pressure",
    "Emotional neglect",
    "Leaving a relationship",
    "Betrayal",
    "Loneliness",
    "Burnout",
    "Guilt about boundaries",
    "Grief",
  ],
  hi: [
    "परिवार का दबाव",
    "भावनात्मक उपेक्षा",
    "रिश्ता छोड़ना",
    "धोखा",
    "अकेलापन",
    "थकान / बर्नआउट",
    "सीमाएँ तय करने का अपराधबोध",
    "दुख / शोक",
  ],
};
const SAMPLE_POSTS = [
  {
    text: "Told my parents I can't come home every weekend anymore. They said I've changed. I have. I still feel like the villain though.",
    want: 2,
    felt: 14,
    theme: { en: "Boundaries with family", hi: "परिवार के साथ सीमाएँ" },
    replies: [
      {
        text: "Same with my mother. It took about a year before she stopped calling it 'changing'. You're allowed to need space.",
        been: true,
      },
    ],
  },
  {
    text: "Shouted at my sister over something tiny again. Saw her face and hated myself. I grew up in a house where yelling was normal and I don't want to be that person.",
    want: 2,
    felt: 11,
    theme: { en: "Handling anger", hi: "गुस्से को संभालना" },
    replies: [
      {
        text: "Noticing her face is where it starts. What helped me was walking out mid-sentence and saying I'd come back. It felt rude at first, but it was so much kinder than finishing the shout.",
        been: true,
      },
    ],
  },
  {
    text: "Third night of not sleeping. Not looking for advice, I just didn't want to be the only one awake with this.",
    want: 0,
    felt: 23,
    theme: { en: "Sleepless nights", hi: "नींद न आने वाली रातें" },
    replies: [],
  },
  {
    text: "He used to read my messages and call it caring. I'm only now realising that wasn't normal.",
    want: 2,
    felt: 31,
    theme: { en: "Leaving a controlling relationship", hi: "नियंत्रण वाले रिश्ते से निकलना" },
    replies: [
      {
        text: "Realising it is the hardest part, and you've done it. It took me months to stop checking if someone was reading over my shoulder.",
        been: true,
      },
      { text: "Not the same thing, but I'm glad you wrote this down.", been: false },
    ],
  },
  {
    text: "आज ऑफिस में किसी से बात नहीं की। घर आकर भी नहीं। बस लिख रही हूँ ताकि लगे कि किसी से बात की।",
    want: 1,
    felt: 9,
    theme: { en: "Loneliness in a new city", hi: "नए शहर में अकेलापन" },
    replies: [
      {
        text: "मैं भी नए शहर में हूँ। मैंने वीकेंड पर एक बुक क्लब जॉइन किया, पहले अजीब लगा पर अब अच्छा लगता है।",
        been: true,
      },
    ],
  },
];
const CRISIS =
  /kill myself|end my life|want to die|wanna die|don'?t want to live|no reason to live|better off without me|suicid|self[- ]?harm|hurt myself|cut myself|मर जाना|मरना चाहत|जीना नहीं|जीने का मन नहीं|आत्महत्या|खुद को नुकसान|ख़ुद को नुकसान/i;
