/* Interface translations. Detailed guides stay in English for now.
   To add a language: copy the "hi" block, translate, and add an <option> in index.html. */
(function () {
  const DICT = {
    hi: {
      "nav.check": "यात्रा जाँचें", "nav.explore": "मैं कहाँ जा सकता हूँ?", "nav.trip": "यात्रा योजना", "nav.tools": "टूल्स", "nav.guides": "गाइड", "nav.updates": "अपडेट",
      "hero.title": "आपका पासपोर्ट <span class=\"hl\">पूरी कहानी नहीं है।</span>",
      "hero.text": "आपके पास पहले से मौजूद वीज़ा और रेज़िडेंस परमिट वे दरवाज़े खोल सकते हैं जो अकेला पासपोर्ट नहीं खोल पाता: वीज़ा-फ़्री प्रवेश, वीज़ा ऑन अराइवल और तेज़ ई-वीज़ा। आप कहीं के भी नागरिक हों और कहीं भी रहते हों, देखिए आप क्या खोल सकते हैं, आवेदन कैसे करें और उतरने से पहले क्या भरें। सब कुछ आधिकारिक स्रोतों से जुड़ा।",
      "f.origin": "कहाँ से उड़ान", "f.passport": "यात्रा का पासपोर्ट", "f.docs": "आपके पास मौजूद अन्य वीज़ा या रेज़िडेंस परमिट",
      "f.docsHint": "(वैकल्पिक, पर असली फ़ायदा यहीं है)", "f.addDoc": "+ वीज़ा या रेज़िडेंस परमिट जोड़ें", "f.dest": "गंतव्य देश",
      "f.date": "यात्रा की तारीख़", "f.dateHint": "(वैकल्पिक, दस्तावेज़ों की वैधता जाँचने के लिए)", "f.checkBtn": "जाँचें मुझे क्या चाहिए",
      "f.exploreBtn": "दिखाएँ मैं कहाँ-कहाँ जा सकता हूँ",
      "trust.title": "हम इसे सही कैसे रखते हैं",
      "trust.1": "सत्यापित नियम (✓) आधिकारिक स्रोत से हाथ से जाँचे गए हैं, और हर नियम पर आख़िरी जाँच की तारीख़ है।",
      "trust.2": "हमारा अपडेट एजेंट रोज़ उन आधिकारिक पेजों को पढ़ता है, जो बदलाव आधिकारिक शब्दों से साबित हों उन्हें अपने-आप लागू करता है, बदले हुए लिंक ठीक करता है और बड़े बदलाव जाँच के लिए इंसान को भेजता है।",
      "trust.3": "बाकी जानकारी एक खुले वैश्विक डेटासेट से है, इसे \"सामान्य डेटा\" लिखा गया है। आधिकारिक लिंक पर पुष्टि करें।",
      "trust.legal": "यह मुफ़्त सामान्य जानकारी है, कानूनी या इमिग्रेशन सलाह नहीं। नियम बदलते रहते हैं; अंतिम फ़ैसला बॉर्डर अधिकारी और एयरलाइन का होता है। बुक करने से पहले आधिकारिक स्रोत देखें।",
      "st.VF": "वीज़ा-फ़्री", "st.VOA": "वीज़ा ऑन अराइवल", "st.ETA": "यात्रा अनुमति (ETA) ज़रूरी", "st.EV": "ई-वीज़ा ज़रूरी (ऑनलाइन आवेदन)",
      "st.VR": "यात्रा से पहले वीज़ा ज़रूरी", "st.NA": "अभी प्रवेश की अनुमति नहीं", "st.SELF": "वीज़ा नहीं चाहिए (आपका अपना देश)",
      "ui.howApply": "आवेदन कैसे करें", "ui.steps": "स्टेप बाय स्टेप", "ui.docs": "ज़रूरी दस्तावेज़", "ui.official": "आधिकारिक वेबसाइट पर जाएँ",
      "ui.forms": "उतरने से पहले भरने वाले फ़ॉर्म", "ui.checklist": "चेकलिस्ट", "ui.note": "मेन्यू और मुख्य परिणाम हिंदी में हैं; विस्तृत गाइड अभी अंग्रेज़ी में हैं।",
      "tools.title": "यात्रा टूल्स", "guides.title": "गाइड", "trip.title": "कई देशों की यात्रा योजना", "updates.title": "नियमों में बदलाव और यात्रियों की रिपोर्ट",
    },
    gu: {
      "nav.check": "પ્રવાસ તપાસો", "nav.explore": "હું ક્યાં જઈ શકું?", "nav.trip": "પ્રવાસ આયોજન", "nav.tools": "ટૂલ્સ", "nav.guides": "માર્ગદર્શિકા", "nav.updates": "અપડેટ્સ",
      "hero.title": "તમારો પાસપોર્ટ <span class=\"hl\">આખી વાર્તા નથી.</span>",
      "hero.text": "તમારી પાસે પહેલેથી રહેલા વિઝા અને રેસિડેન્સ પરમિટ એવા દરવાજા ખોલી શકે છે જે ફક્ત પાસપોર્ટ ખોલી શકતો નથી: વિઝા-ફ્રી પ્રવેશ, વિઝા ઓન અરાઇવલ અને ઝડપી ઈ-વિઝા. તમે ગમે તે દેશના નાગરિક હો અને ગમે ત્યાં રહેતા હો, જુઓ તમે શું ખોલી શકો, અરજી કેવી રીતે કરવી અને ઉતરતા પહેલાં શું ભરવું. બધું સત્તાવાર સ્ત્રોતો સાથે જોડાયેલું.",
      "f.origin": "ક્યાંથી ઉડાન", "f.passport": "પ્રવાસનો પાસપોર્ટ", "f.docs": "તમારી પાસેના અન્ય વિઝા કે રેસિડેન્સ પરમિટ",
      "f.docsHint": "(વૈકલ્પિક, પણ ખરો ફાયદો અહીં છે)", "f.addDoc": "+ વિઝા કે રેસિડેન્સ પરમિટ ઉમેરો", "f.dest": "જવાનો દેશ",
      "f.date": "પ્રવાસની તારીખ", "f.dateHint": "(વૈકલ્પિક, દસ્તાવેજોની માન્યતા તપાસવા)", "f.checkBtn": "મને શું જોઈએ તે તપાસો",
      "f.exploreBtn": "હું ક્યાં ક્યાં જઈ શકું તે બતાવો",
      "trust.title": "અમે આ માહિતી સાચી કેવી રીતે રાખીએ છીએ",
      "trust.1": "ચકાસેલા નિયમો (✓) સત્તાવાર સ્ત્રોત સાથે હાથથી તપાસાયા છે, અને દરેક પર છેલ્લી તપાસની તારીખ છે.",
      "trust.2": "અમારો અપડેટ એજન્ટ રોજ એ સત્તાવાર પેજ વાંચે છે, જે ફેરફાર સત્તાવાર શબ્દોથી સાબિત થાય તે આપમેળે લાગુ કરે છે, ખસેલી લિંક સુધારે છે અને મોટા ફેરફાર તપાસ માટે વ્યક્તિને મોકલે છે.",
      "trust.3": "બાકીની માહિતી ખુલ્લા વૈશ્વિક ડેટાસેટમાંથી છે, તેને \"સામાન્ય ડેટા\" લખ્યું છે. સત્તાવાર લિંક પર ખાતરી કરો.",
      "trust.legal": "આ મફત સામાન્ય માહિતી છે, કાનૂની કે ઇમિગ્રેશન સલાહ નથી. નિયમો બદલાતા રહે છે; અંતિમ નિર્ણય બોર્ડર અધિકારી અને એરલાઇનનો હોય છે. બુક કરતા પહેલાં સત્તાવાર સ્ત્રોત જુઓ.",
      "st.VF": "વિઝા-ફ્રી", "st.VOA": "વિઝા ઓન અરાઇવલ", "st.ETA": "પ્રવાસ મંજૂરી (ETA) જરૂરી", "st.EV": "ઈ-વિઝા જરૂરી (ઓનલાઇન અરજી)",
      "st.VR": "પ્રવાસ પહેલાં વિઝા જરૂરી", "st.NA": "હાલ પ્રવેશની મંજૂરી નથી", "st.SELF": "વિઝા નથી જોઈતો (તમારો પોતાનો દેશ)",
      "ui.howApply": "અરજી કેવી રીતે કરવી", "ui.steps": "પગલે પગલે", "ui.docs": "જરૂરી દસ્તાવેજો", "ui.official": "સત્તાવાર વેબસાઇટ પર જાઓ",
      "ui.forms": "ઉતરતા પહેલાં ભરવાના ફોર્મ", "ui.checklist": "ચેકલિસ્ટ", "ui.note": "મેનુ અને મુખ્ય પરિણામો ગુજરાતીમાં છે; વિગતવાર માર્ગદર્શિકા હાલ અંગ્રેજીમાં છે.",
      "tools.title": "પ્રવાસ ટૂલ્સ", "guides.title": "માર્ગદર્શિકા", "trip.title": "ઘણા દેશોના પ્રવાસનું આયોજન", "updates.title": "નિયમોમાં ફેરફાર અને પ્રવાસીઓના અહેવાલ",
    },
  };
  let lang = "en";
  try { lang = localStorage.getItem("entrycheck.lang") || "en"; } catch (e) {}
  if (!DICT[lang] && lang !== "en") lang = "en";
  const original = new WeakMap();

  window.t = function (key, fallback) { return (DICT[lang] && DICT[lang][key]) || fallback || key; };
  window.getLang = () => lang;

  function apply() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      if (!original.has(el)) original.set(el, el.innerHTML);
      const k = el.dataset.i18n, tr = DICT[lang] && DICT[lang][k];
      el.innerHTML = tr ? (/^<span class="hl">|<span class="hl">/.test(tr) ? tr : tr.replace(/[<>]/g, "")) : original.get(el);
    });
    let note = document.getElementById("lang-note");
    if (lang !== "en") {
      if (!note) { note = document.createElement("div"); note.id = "lang-note"; note.className = "lang-note"; document.querySelector("main").prepend(note); }
      note.textContent = window.t("ui.note");
    } else if (note) note.remove();
  }
  window.applyI18n = apply;

  document.addEventListener("DOMContentLoaded", () => {
    const sel = document.getElementById("lang");
    if (sel) {
      sel.value = lang;
      sel.addEventListener("change", () => {
        lang = sel.value;
        try { localStorage.setItem("entrycheck.lang", lang); } catch (e) {}
        apply();
        document.dispatchEvent(new CustomEvent("entrycheck:lang"));
      });
    }
    apply();
  });
})();
