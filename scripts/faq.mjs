// Questions and answers on a few static pages, each in English and Spanish. pages.mjs shows them
// as plain rows under "Frequently asked questions" and gives the same text to search and answer
// engines as a schema.org FAQPage. The answers state only what the catalog, the README and the
// app's About view say; tests/pages.test.mjs checks their figures against the catalog, so a data
// change that makes an answer wrong fails the tests until the answer is updated here.
// {certs} and {issuers} are filled in from the catalog.

export const FAQ = {
  /** The certification index (c/ and es/c/): questions about pathfinder itself. */
  index: {
    en: [
      {
        q: 'How do I compare IT certifications by price, format and exam domains?',
        a: 'pathfinder puts up to four certifications side by side, with the price, the exam length, the number of questions, the passing score, the validity and the exam domains of each. Press the + on each one, open Compare, and share the link if someone else should see the same table. The catalog has {certs} certifications from {issuers} issuers.',
      },
      {
        q: 'Where do pathfinder\'s prices and exam facts come from?',
        a: 'Every fact comes from the issuer\'s own page, and each certification lists its sources and the date they were checked. The whole catalog was checked between November and December 2026, and every Monday a job lists what was checked more than 45 days ago. Prices change and vary by country, so confirm with the issuer before you pay.',
      },
      {
        q: 'Are pathfinder\'s practice questions real exam questions?',
        a: 'No, they are original questions, never real or recalled exam questions. Eight certifications have them for now: CompTIA Security+, ISC2 CC, AWS Cloud Practitioner, AWS AI Practitioner, AWS Solutions Architect Associate, Microsoft Azure Fundamentals, Microsoft Security Fundamentals and Claude Architect Foundations. Each set is in English and Spanish, under CC BY 4.0.',
      },
      {
        q: 'Is pathfinder free, and what does it keep about me?',
        a: 'pathfinder is free and open source, and it uses no cookies and keeps no personal data. It counts visits anonymously with Vercel Web Analytics, and your preferences, comparisons and practice history stay in your browser. What you type in the chat goes through pathfinder\'s server to Claude, a model by Anthropic, and pathfinder does not store the conversation.',
      },
      {
        q: 'Who makes pathfinder?',
        a: 'pathfinder is made by Legios, a small software studio from Rosario, Argentina, that builds open source tools, founded by Sol Soletti and Valentín Torassa Colombero. The code and the data are on GitHub under the MIT license, and corrections are welcome there.',
      },
    ],
    es: [
      {
        q: '¿Cómo comparo certificaciones de IT por precio, formato y dominios del examen?',
        a: 'pathfinder pone hasta cuatro certificaciones lado a lado, con el precio, la duración del examen, la cantidad de preguntas, el puntaje para aprobar, la vigencia y los dominios de cada una. Tocás el + de cada una, abrís Comparar y, si querés que otra persona vea la misma tabla, compartís el link. El catálogo tiene {certs} certificaciones de {issuers} emisores.',
      },
      {
        q: '¿De dónde salen los precios y los datos de cada examen?',
        a: 'Cada dato sale de la página del propio emisor, y cada certificación lista sus fuentes y la fecha en que se verificaron. Todo el catálogo se verificó entre noviembre y diciembre de 2026, y cada lunes un proceso lista lo que lleva más de 45 días sin revisar. Los precios cambian y varían según el país, así que confirmalos con el emisor antes de pagar.',
      },
      {
        q: '¿Las preguntas de práctica de pathfinder son preguntas reales del examen?',
        a: 'No, son preguntas originales, nunca preguntas reales ni recordadas de un examen. Por ahora las tienen ocho certificaciones: CompTIA Security+, ISC2 CC, AWS Cloud Practitioner, AWS AI Practitioner, AWS Solutions Architect Associate, Microsoft Azure Fundamentals, Microsoft Security Fundamentals y Claude Architect Foundations. Cada juego está en inglés y en español, con licencia CC BY 4.0.',
      },
      {
        q: '¿pathfinder es gratis? ¿Qué guarda de mí?',
        a: 'pathfinder es gratis y de código abierto, y no usa cookies ni guarda datos personales. Cuenta las visitas de forma anónima con Vercel Web Analytics, y tus preferencias, comparaciones e historial de práctica quedan en tu navegador. Lo que escribís en el chat pasa por el servidor de pathfinder hasta Claude, un modelo de Anthropic, y pathfinder no guarda la conversación.',
      },
      {
        q: '¿Quién hace pathfinder?',
        a: 'pathfinder lo hace Legios, un pequeño estudio de software de Rosario, Argentina, que hace herramientas open source, fundado por Sol Soletti y Valentín Torassa Colombero. El código y los datos están en GitHub con licencia MIT, y ahí se reciben correcciones.',
      },
    ],
  },
  /** One certification's page, by id, next to its exam facts. */
  cert: {
    'aws-aif-c01': {
      en: [
        {
          q: 'How much does the AWS AI Practitioner exam cost, and how many questions does it have?',
          a: 'The AWS Certified AI Practitioner exam (AIF-C01) costs US$100 and has 65 questions, 50 of them scored, to answer in 90 minutes. It passes at 700 on a scale of 100 to 1,000, and the certification is valid for 3 years. These are the figures AWS publishes, checked on 17 November 2026; prices change and vary by country.',
        },
      ],
      es: [
        {
          q: '¿Cuánto cuesta el examen AWS AI Practitioner y cuántas preguntas tiene?',
          a: 'El examen AWS Certified AI Practitioner (AIF-C01) cuesta US$100 y tiene 65 preguntas, de las que puntúan 50, para responder en 90 minutos. Se aprueba con 700 en una escala de 100 a 1.000, y la certificación tiene una vigencia de 3 años. Son los datos que publica AWS, verificados el 17 de noviembre de 2026; los precios cambian y varían según el país.',
        },
      ],
    },
  },
  /** One comparison page, by its folder name (c/vs/<a>-vs-<b>/), next to "How they differ". */
  vs: {
    'aws-saa-vs-microsoft-az-104': {
      en: [
        {
          q: 'AWS SAA-C03 vs AZ-104: which one should I take first?',
          a: 'In pathfinder\'s study paths neither comes first. They are alternatives for the same step, SAA-C03 on the AWS path after Cloud Practitioner (CLF-C02) and AZ-104 on the Azure path after Azure Fundamentals (AZ-900), and both are associate level. SAA-C03 lists at US$150, has 65 questions in 130 minutes and is valid for 3 years; AZ-104 is priced by country (US$165 in the United States, US$99 in most of Latin America), lasts 100 minutes and is valid for 1 year, renewable free online.',
        },
      ],
      es: [
        {
          q: 'AWS SAA-C03 o AZ-104: ¿cuál conviene rendir primero?',
          a: 'En las rutas de estudio de pathfinder ninguna va antes que la otra. Son alternativas para el mismo paso, SAA-C03 en la ruta de AWS después de Cloud Practitioner (CLF-C02) y AZ-104 en la de Azure después de Azure Fundamentals (AZ-900), y las dos son de nivel asociado. SAA-C03 cuesta US$150 de lista, tiene 65 preguntas en 130 minutos y una vigencia de 3 años; AZ-104 tiene precio según el país (US$165 en Estados Unidos, US$99 en Argentina y casi toda Latinoamérica), dura 100 minutos y tiene una vigencia de 1 año, que se renueva gratis online.',
        },
      ],
    },
  },
};
