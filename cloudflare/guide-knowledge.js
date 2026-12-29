
const quran = ref => ({
  title: `Quran ${ref}`,
  url: `https://quran.com/${ref.replace(':', '/')}`,
  sourceType: 'Quran'
});

const hadith = (book, id, title) => ({
  title: `${title} ${id}`,
  url: `https://sunnah.com/${book}:${id}`,
  sourceType: 'Hadith'
});

const KNOWLEDGE = [
  {
    aliases: [
      'islam', 'isalm', 'islm', 'iskam'
    ],

    normal: `Islam means submission to Allah through faith, worship and obedience to His guidance.

Its central belief is Tawheed: worshipping Allah alone.

Reference: Quran 3:19 and Sahih al-Bukhari 8.`,

    detailed: `**What is Islam?**

Islam means submission to Allah and living according to His guidance.

**Core belief**

Islam teaches the oneness of Allah and recognizes Muhammad ﷺ as His final messenger.

**Five pillars**

1. Shahadah — Declaration of faith.
2. Salah — Obligatory prayers.
3. Zakat — Obligatory charity.
4. Sawm — Ramadan fasting.
5. Hajj — Pilgrimage for those able to undertake it.

Islam also emphasizes justice, compassion, honesty, patience and good character.

References: Quran 3:19 and Sahih al-Bukhari 8.`,

    sources: [
      quran('3:19'),
      hadith('bukhari', '8', 'Sahih al-Bukhari')
    ]
  },

  {
    aliases: [
      'tahajjud', 'tahajud', 'tahejjud',
      'tahaajud', 'night prayer', 'qiyam al layl'
    ],

    normal: `Tahajjud is a voluntary night prayer, commonly performed after sleeping and waking before Fajr.

It provides an opportunity to worship Allah, seek forgiveness and make dua.

Reference: Quran 17:79 and Sahih Muslim 1163b.`,

    detailed: `**Tahajjud — Night Prayer**

Tahajjud is a voluntary prayer performed during the night.

**Importance**

Quran 17:79 instructs the Prophet Muhammad ﷺ to perform additional night prayer.

Sahih Muslim 1163b describes the excellence of night prayer after the obligatory prayers.

**Time**

Voluntary night prayer is performed after Isha and before Fajr.

**Purpose**

It provides an opportunity for worship, supplication, reflection and seeking forgiveness.`,

    sources: [
      quran('17:79'),
      hadith('muslim', '1163b', 'Sahih Muslim')
    ]
  },

  {
    aliases: [
      'how to pray tahajjud',
      'how to perform tahajjud',
      'how to offer tahajjud',
      'how to pray tahajud'
    ],

    normal: `**How to pray Tahajjud**

1. Perform Wudu if necessary.
2. Make the intention to offer voluntary night prayer.
3. Pray two rak'ahs as a regular voluntary prayer.
4. Continue in sets of two rak'ahs if desired.
5. Make dua and seek forgiveness.
6. Conclude with Witr if you have not already prayed it.

Complete your prayer before Fajr.

Reference: Sahih al-Bukhari 990.`,

    detailed: `**Method of Tahajjud Prayer**

Tahajjud is voluntary night worship.

**Preparation**

Ensure you are in a state of ritual purity and intend to worship Allah.

**Prayer**

Offer two rak'ahs of voluntary Salah, then conclude with Salam. Additional rak'ahs may be prayed in pairs.

**Witr**

If Witr has not already been offered, you may conclude your night prayers with Witr.

**Supplication**

Make sincere dua and seek Allah's forgiveness.

Reference: Sahih al-Bukhari 990.`,

    sources: [
      quran('17:79'),
      hadith('bukhari', '990', 'Sahih al-Bukhari')
    ]
  },

  {
    aliases: [
      'sabr', 'sabar', 'patience'
    ],

    normal: `Sabr means patience, perseverance and steadfastness during worship and difficulties.

Quran 2:153 teaches believers to seek help through patience and prayer.`,

    detailed: `**Sabr — Patience**

Sabr means remaining steadfast in faith while facing difficulties.

It includes patience in worship, self-control in avoiding wrongdoing and perseverance during hardship.

Islam encourages patience alongside practical efforts to improve one's circumstances.

Reference: Quran 2:153.`,

    sources: [
      quran('2:153')
    ]
  },

  {
    aliases: [
      'tawbah', 'tawba', 'taubah', 'repentance',
      'forgiveness'
    ],

    normal: `Tawbah means sincerely returning to Allah after wrongdoing.

It includes regret, stopping the wrongdoing and resolving not to repeat it.

Reference: Quran 39:53.`,

    detailed: `**Tawbah — Repentance**

Tawbah is the sincere act of returning to Allah.

**Conditions**

1. Abandon the wrongdoing.
2. Feel genuine regret.
3. Resolve not to repeat it.
4. Restore other people's rights where applicable.

Quran 39:53 encourages hope in Allah's mercy, while Quran 25:70 connects repentance with faith and righteous conduct.`,

    sources: [
      quran('39:53'),
      quran('25:70')
    ]
  },

  {
    aliases: [
      'tawheed', 'tawhid', 'tawheeed',
      'oneness of allah'
    ],

    normal: `Tawheed means affirming the oneness of Allah and worshipping Him alone.

It is the foundation of Islamic belief.

Reference: Surah Al-Ikhlas 112:1–4.`,

    detailed: `**Tawheed — Oneness of Allah**

Tawheed affirms that Allah has no partners and alone deserves worship.

Surah Al-Ikhlas describes Allah's oneness, independence and uniqueness.

Tawheed is expressed through sincere worship, supplication and reliance upon Allah.`,

    sources: [
      quran('112:1'),
      quran('112:4')
    ]
  },

  {
    aliases: [
      'dua', 'duaa', 'supplication'
    ],

    normal: `Dua means supplication to Allah, asking for guidance, forgiveness, help and goodness.

Reference: Quran 2:186.`,

    detailed: `**Dua — Supplication**

Dua is an expression of worship, humility and reliance upon Allah.

Muslims may make dua for guidance, forgiveness, wellbeing and beneficial outcomes.

Quran 2:186 emphasizes Allah's nearness and response to supplication.

Dua should accompany responsible effort and patience.`,

    sources: [
      quran('2:186')
    ]
  },

  {
    aliases: [
      'five pillars', '5 pillars',
      'five pillars of islam', '5 pillars of islam',
      'pillars of islam'
    ],

    normal: `**Five Pillars of Islam**

1. Shahadah.
2. Salah.
3. Zakat.
4. Sawm.
5. Hajj.

Reference: Sahih al-Bukhari 8.`,

    detailed: `**Five Pillars of Islam**

**Shahadah:** Declaration of faith.

**Salah:** Observing the obligatory daily prayers.

**Zakat:** Giving obligatory charity when its conditions are met.

**Sawm:** Observing Ramadan fasting, subject to religious exemptions.

**Hajj:** Performing pilgrimage when one is able.

Reference: Sahih al-Bukhari 8.`,

    sources: [
      hadith('bukhari', '8', 'Sahih al-Bukhari')
    ]
  }
];

function normalizeQuestion(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(
      /^(?:please\s+)?(?:what does (?:the )?quran say about|what is the meaning of|what are the benefits of|what is the benefit of|what does|what is|what are|explain|tell me about|meaning of|benefits of|benefit of|define)\s+/,
      ''
    )
    .replace(
      /^(?:how (?:do|can|should) i)\s+/,
      'how to '
    )
    .replace(/^the\s+/, '')
    .replace(
      /\s+(?:mean|means|meaning|in islam|please|benefits)$/,
      ''
    )
    .trim();
}

export function findGuideTopic(question, research = false) {
  const query = normalizeQuestion(question);

  const topic = KNOWLEDGE.find(item =>
    item.aliases.includes(query)
  );

  if (!topic) {
    return null;
  }

  return {
    answer: research ? topic.detailed : topic.normal,
    sources: topic.sources
  };
}
