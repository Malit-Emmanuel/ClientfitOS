/**
 * Consent form text, English and Kiswahili.
 * DRAFT — to be reviewed by a Kenyan data-protection lawyer before real client data
 * (Decision Q-28). Bump CONSENT_VERSION whenever the wording changes.
 */
export const CONSENT_VERSION = "CF-CONSENT-v0.1-DRAFT-2026-12";

export type Lang = "en" | "sw";
export type Purpose =
  | "service_delivery"
  | "readiness_screening"
  | "storage_outside_kenya"
  | "ai_assistance"
  | "nutrition"
  | "progress_photos"
  | "client_portal";

export const REQUIRED_PURPOSES: Purpose[] = ["service_delivery", "readiness_screening", "storage_outside_kenya"];
export const OPTIONAL_PURPOSES: Purpose[] = ["ai_assistance", "nutrition", "progress_photos", "client_portal"];

export const PURPOSE_TEXT: Record<Purpose, Record<Lang, { title: string; body: string }>> = {
  service_delivery: {
    en: {
      title: "Coaching records",
      body: "My coach may record my goals, training sessions, measurements, test results and wellbeing check-ins to plan and review my coaching.",
    },
    sw: {
      title: "Kumbukumbu za mafunzo",
      body: "Kocha wangu anaweza kurekodi malengo yangu, vipindi vya mazoezi, vipimo, matokeo ya majaribio na tathmini za hali yangu ili kupanga na kukagua mafunzo yangu.",
    },
  },
  readiness_screening: {
    en: {
      title: "Readiness screening (PAR-Q+)",
      body: "My coach may record my yes/no answers to the PAR-Q+ questionnaire and whether I need advice from a health professional before exercising. Names of conditions or medicines are not stored.",
    },
    sw: {
      title: "Uchunguzi wa utayari (PAR-Q+)",
      body: "Kocha wangu anaweza kurekodi majibu yangu ya ndiyo/hapana kwenye dodoso la PAR-Q+ na kama ninahitaji ushauri wa mtaalamu wa afya kabla ya kufanya mazoezi. Majina ya magonjwa au dawa hayahifadhiwi.",
    },
  },
  storage_outside_kenya: {
    en: {
      title: "Secure storage outside Kenya",
      body: "My records are stored securely with service providers in the European Union (Germany and the Netherlands), which have strong data-protection laws.",
    },
    sw: {
      title: "Uhifadhi salama nje ya Kenya",
      body: "Kumbukumbu zangu zinahifadhiwa kwa usalama na watoa huduma katika Umoja wa Ulaya (Ujerumani na Uholanzi), ambao wana sheria imara za kulinda data.",
    },
  },
  ai_assistance: {
    en: {
      title: "AI assistance (optional)",
      body: "My coach may use ClientFit OS's AI tools to help explain exercises and draft plans from my records. My coach reviews every suggestion. My data is not used to train AI models.",
    },
    sw: {
      title: "Msaada wa AI (hiari)",
      body: "Kocha wangu anaweza kutumia zana za AI za ClientFit OS kusaidia kueleza mazoezi na kuandaa mipango kutokana na kumbukumbu zangu. Kocha wangu hukagua kila pendekezo. Data yangu haitumiki kufundisha mifumo ya AI.",
    },
  },
  nutrition: {
    en: {
      title: "Food preferences and habits (optional)",
      body: "My coach may record the food preferences and eating habits I choose to share, to suggest practical meal ideas. I do not have to share any food information.",
    },
    sw: {
      title: "Mapendeleo na mazoea ya chakula (hiari)",
      body: "Kocha wangu anaweza kurekodi mapendeleo na mazoea ya chakula ninayochagua kushiriki, ili kupendekeza mawazo ya milo yanayotekelezeka. Silazimiki kushiriki taarifa yoyote ya chakula.",
    },
  },
  progress_photos: {
    en: {
      title: "Progress photos (optional)",
      body: "My coach may store progress photos privately. They are never shared publicly or used in marketing.",
    },
    sw: {
      title: "Picha za maendeleo (hiari)",
      body: "Kocha wangu anaweza kuhifadhi picha za maendeleo kwa faragha. Hazitashirikiwa hadharani wala kutumika katika matangazo.",
    },
  },
  client_portal: {
    en: {
      title: "Client app access (optional, later)",
      body: "I may be invited to log in to the ClientFit OS app to see my plan and progress and to enter my own data.",
    },
    sw: {
      title: "Kuingia kwenye programu (hiari, baadaye)",
      body: "Ninaweza kualikwa kuingia kwenye programu ya ClientFit OS kuona mpango na maendeleo yangu na kuingiza data yangu mwenyewe.",
    },
  },
};

export const FORM_TEXT: Record<Lang, Record<string, string>> = {
  en: {
    title: "Client consent — ClientFit OS",
    intro:
      "This form explains what information your coach keeps about you and why. Please read each item and tick the ones you agree to. The first three are needed to coach you. The others are your choice, and saying no does not affect your coaching.",
    controller: "Your information is kept by Emmanuel Malit, fitness and wellness coach, Nairobi, Kenya.",
    rights:
      "You can ask to see, correct, export or delete your information, and you can withdraw any consent at any time by telling your coach. Withdrawing does not undo what was done before. Records are kept for 2 years after coaching ends, then deleted or anonymised.",
    notMedical:
      "ClientFit OS supports general fitness and wellness coaching. It does not diagnose, treat or monitor any medical condition and does not replace advice from a qualified health professional.",
    required: "Needed for coaching",
    optional: "Your choice",
    agree: "I agree",
    clientName: "Client name",
    signature: "Signature",
    date: "Date",
    coach: "Coach",
    version: "Form version",
  },
  sw: {
    title: "Idhini ya mteja — ClientFit OS",
    intro:
      "Fomu hii inaeleza taarifa ambazo kocha wako anahifadhi kukuhusu na sababu zake. Tafadhali soma kila kipengele na uweke alama kwenye unavyokubali. Vitatu vya kwanza vinahitajika ili kukufundisha. Vingine ni hiari yako, na kukataa hakuathiri mafunzo yako.",
    controller: "Taarifa zako zinahifadhiwa na Emmanuel Malit, kocha wa mazoezi na ustawi, Nairobi, Kenya.",
    rights:
      "Unaweza kuomba kuona, kusahihisha, kupokea nakala au kufuta taarifa zako, na unaweza kuondoa idhini yoyote wakati wowote kwa kumwambia kocha wako. Kuondoa idhini hakubadilishi yaliyofanyika awali. Kumbukumbu huhifadhiwa kwa miaka 2 baada ya mafunzo kuisha, kisha hufutwa au kufanywa zisizotambulisha mtu.",
    notMedical:
      "ClientFit OS inasaidia mafunzo ya jumla ya mazoezi na ustawi. Haitambui, haitibu wala haifuatilii ugonjwa wowote na haichukui nafasi ya ushauri wa mtaalamu wa afya aliyehitimu.",
    required: "Inahitajika kwa mafunzo",
    optional: "Hiari yako",
    agree: "Ninakubali",
    clientName: "Jina la mteja",
    signature: "Sahihi",
    date: "Tarehe",
    coach: "Kocha",
    version: "Toleo la fomu",
  },
};
