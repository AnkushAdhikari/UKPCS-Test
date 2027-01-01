/* UKPCS Atlas & Quiz Shared Data, Exact District Alias Resolver & Uttarakhand-Only Canvas Mask */
(function (global) {
  "use strict";

  // Exact District Alias Table (prevents Pauri / Tehri substring collision)
  const DISTRICT_ALIASES = {
    almora: "almora",
    bageshwar: "bageshwar",
    chamoli: "chamoli",
    champawat: "champawat",
    dehradun: "dehradun",
    dehrahun: "dehradun",
    haridwar: "haridwar",
    hardwar: "haridwar",
    nainital: "nainital",
    pauri: "pauri-garhwal",
    paurigarhwal: "pauri-garhwal",
    garhwal: "pauri-garhwal",
    pithoragarh: "pithoragarh",
    rudraprayag: "rudraprayag",
    rudraprayagdist: "rudraprayag",
    tehri: "tehri-garhwal",
    tehrigarhwal: "tehri-garhwal",
    udhamsinghnagar: "udham-singh-nagar",
    usnagar: "udham-singh-nagar",
    uttarkashi: "uttarkashi"
  };

  function resolveDistrictId(raw) {
    const key = String(raw || "").toLowerCase().replace(/[^a-z]/g, "");
    return DISTRICT_ALIASES[key] || null;
  }

  // District id for one boundary shape. Boundary files name the field differently (your main file uses Dist_Name)
  function districtIdOfFeature(feature) {
    const p = (feature && feature.properties) || {};
    return resolveDistrictId(p.Dist_Name || p.DISTRICT || p.district || p.dtname || p.NAME_2 || p.name);
  }

  // 42 Verified Uttarakhand Locations (Districts, Peaks, Panch Prayags, Passes, Lakes, Parks, Dams, Airports)
  const LOCATIONS = [
    // 13 Districts
    { id: "dehradun", name: "Dehradun", category: "district", division: "Garhwal", hq: "Dehradun", lat: 30.33, lng: 78.06, intlBorder: "None", metricLabel: "Status", metricValue: "Winter Capital", rivers: "Yamuna, Tons, Song", parks: "Rajaji NP (part)",
      facts: [
        { text: "Winter capital of Uttarakhand (Gairsain is the summer capital).", source: "Uttarakhand State Profile (uk.gov.in)", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Westernmost district of Uttarakhand, bordering Himachal Pradesh and Uttar Pradesh.", source: "Uttarakhand Administrative Map", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },
    { id: "haridwar", name: "Haridwar", category: "district", division: "Garhwal", hq: "Haridwar", lat: 29.945, lng: 78.163, intlBorder: "None", metricLabel: "Population (2011)", metricValue: "1,890,422 (Highest)", rivers: "Ganga, Solani", parks: "Rajaji NP (part)",
      facts: [
        { text: "Most populous district of Uttarakhand (1,890,422 in Census 2011).", source: "Census of India 2011", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Point where the Ganga exits the Himalayan foothills into the Indo-Gangetic plains.", source: "Uttarakhand Geography Profile", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },
    { id: "tehri-garhwal", name: "Tehri Garhwal", category: "district", division: "Garhwal", hq: "New Tehri", lat: 30.38, lng: 78.48, intlBorder: "None", metricLabel: "Area", metricValue: "4,080 km²", rivers: "Bhagirathi, Bhilangna, Alaknanda", parks: "None",
      facts: [
        { text: "Headquarters is New Tehri; hosts Tehri Dam (260.5 m) at the Bhagirathi–Bhilangna confluence.", source: "THDC India / District Profile", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Devprayag (Alaknanda + Bhagirathi = Ganga) lies in Tehri Garhwal.", source: "Uttarakhand Tourism", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },
    { id: "uttarkashi", name: "Uttarkashi", category: "district", division: "Garhwal", hq: "Uttarkashi", lat: 30.73, lng: 78.45, intlBorder: "Tibet (China)", metricLabel: "Area", metricValue: "8,016 km² (2nd Largest)", rivers: "Bhagirathi, Yamuna, Tons", parks: "Gangotri NP, Govind Pashu Vihar NP",
      facts: [
        { text: "Second-largest district by area (8,016 km²); contains both Gangotri and Yamunotri sources.", source: "District Profile, Uttarkashi", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Shares an international border with Tibet (China) and interstate border with Himachal Pradesh.", source: "Uttarakhand Administrative Map", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },
    { id: "chamoli", name: "Chamoli", category: "district", division: "Garhwal", hq: "Gopeshwar", lat: 30.42, lng: 79.33, intlBorder: "Tibet (China)", metricLabel: "Area", metricValue: "8,030 km² (Largest)", rivers: "Alaknanda, Dhauliganga, Pindar, Nandakini", parks: "Nanda Devi NP, Valley of Flowers NP",
      facts: [
        { text: "Largest district of Uttarakhand by area (8,030 km²); headquarters is Gopeshwar.", source: "Uttarakhand State Biodiversity Board", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Home to Nanda Devi (7,817 m), Valley of Flowers UNESCO site, Badrinath, and Gairsain (summer capital).", source: "Uttarakhand State Profile", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },
    { id: "rudraprayag", name: "Rudraprayag", category: "district", division: "Garhwal", hq: "Rudraprayag", lat: 30.285, lng: 78.98, intlBorder: "None", metricLabel: "Area", metricValue: "1,984 km²", rivers: "Alaknanda, Mandakini", parks: "Kedarnath Wildlife Sanctuary",
      facts: [
        { text: "Named after the confluence of Alaknanda and Mandakini rivers; contains Kedarnath shrine.", source: "District Profile, Rudraprayag", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Lowest population among Uttarakhand districts (242,285 in Census 2011).", source: "Census of India 2011", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },
    { id: "pauri-garhwal", name: "Pauri Garhwal", category: "district", division: "Garhwal", hq: "Pauri", lat: 30.15, lng: 78.78, intlBorder: "None", metricLabel: "Neighbors", metricValue: "7 UK Districts (Max)", rivers: "Alaknanda, Nayar, Ramganga", parks: "Jim Corbett NP (part), Rajaji NP (part)",
      facts: [
        { text: "Touches 7 other Uttarakhand districts (highest in the state) plus Uttar Pradesh.", source: "Uttarakhand Administrative Map", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Area 5,329 km²; headquarters is Pauri.", source: "District Profile, Pauri Garhwal", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },
    { id: "nainital", name: "Nainital", category: "district", division: "Kumaon", hq: "Nainital", lat: 29.3919, lng: 79.4542, intlBorder: "None", metricLabel: "Highlight", metricValue: "High Court & Lake District", rivers: "Kosi, Gaula, Ramganga", parks: "Jim Corbett NP (part)",
      facts: [
        { text: "Seat of the Uttarakhand High Court (Nainital) and famous for Naini, Bhimtal, Sattal, and Naukuchiatal lakes.", source: "Uttarakhand Tourism / High Court", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Haldwani in Nainital is the largest commercial hub of Kumaon.", source: "District Profile, Nainital", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },
    { id: "almora", name: "Almora", category: "district", division: "Kumaon", hq: "Almora", lat: 29.5971, lng: 79.6591, intlBorder: "None", metricLabel: "Sex Ratio (2011)", metricValue: "1,139 (Highest)", rivers: "Kosi, Suyal, Ramganga", parks: "Binsar Wildlife Sanctuary",
      facts: [
        { text: "Founded in 1568 by Chand ruler King Kalyan Chand; cultural capital of Kumaon.", source: "District Profile, Almora", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Recorded the highest sex ratio in Uttarakhand (1,139 females per 1,000 males) in Census 2011.", source: "Census of India 2011", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },
    { id: "pithoragarh", name: "Pithoragarh", category: "district", division: "Kumaon", hq: "Pithoragarh", lat: 29.58, lng: 80.22, intlBorder: "Tibet (China) & Nepal", metricLabel: "Border", metricValue: "Only Dual Intl Border", rivers: "Kali (Sharda), Gori Ganga, Dhauliganga East", parks: "Askot Wildlife Sanctuary",
      facts: [
        { text: "Easternmost district of Uttarakhand and the only district bordering both Tibet (China) and Nepal.", source: "Uttarakhand Administrative Map", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Contains Lipulekh Pass (Kailash Mansarovar route), Milam Glacier, and Panchchuli peaks.", source: "District Profile, Pithoragarh", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },
    { id: "bageshwar", name: "Bageshwar", category: "district", division: "Kumaon", hq: "Bageshwar", lat: 29.85, lng: 79.77, intlBorder: "None", metricLabel: "Confluence", metricValue: "Saryu & Gomti", rivers: "Saryu, Gomti, Pindar", parks: "None",
      facts: [
        { text: "Located at the sacred confluence of Saryu and Gomti rivers; site of the 1921 Coolie-Begar abolition pledge.", source: "District Profile, Bageshwar", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Carved out of Almora in 1997; gateway to Pindari, Kafni, and Sunderdhunga glaciers.", source: "Uttarakhand Tourism", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },
    { id: "champawat", name: "Champawat", category: "district", division: "Kumaon", hq: "Champawat", lat: 29.33, lng: 80.10, intlBorder: "Nepal", metricLabel: "Area", metricValue: "1,765.78 km² (Smallest)", rivers: "Kali (Sharda), Lohawati", parks: "Nandhaur WLS (part)",
      facts: [
        { text: "Smallest district of Uttarakhand by area (1,765.78 km²).", source: "District Profile, Champawat", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Early capital of the Chand Dynasty; borders Nepal along the Kali (Sharda) River.", source: "Uttarakhand History & Admin Map", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },
    { id: "udham-singh-nagar", name: "Udham Singh Nagar", category: "district", division: "Kumaon", hq: "Rudrapur", lat: 28.98, lng: 79.40, intlBorder: "Nepal", metricLabel: "Region", metricValue: "Terai Food Bowl", rivers: "Kosi, Gola, Sharda", parks: "None",
      facts: [
        { text: "Southernmost Terai district; headquarters is Rudrapur; known as Uttarakhand's food bowl.", source: "District Profile, US Nagar", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" },
        { text: "Home to G. B. Pant University (Pantnagar, India's first agricultural university, 1960) and Pantnagar Airport.", source: "GBPUAT / Uttarakhand Profile", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }
      ] },

    // 6 Himalayan Peaks
    { id: "nanda-devi", name: "Nanda Devi (7,817 m)", category: "peak", division: "Chamoli", districtId: "chamoli", lat: 30.3758, lng: 79.9708, metricLabel: "Elevation", metricValue: "7,817 m", facts: [{ text: "Highest mountain peak entirely within Uttarakhand (7,817 m), located in Chamoli.", source: "Survey of India", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "kamet", name: "Kamet (7,756 m)", category: "peak", division: "Chamoli", districtId: "chamoli", lat: 30.92, lng: 79.5917, metricLabel: "Elevation", metricValue: "7,756 m", facts: [{ text: "Second-highest peak in Uttarakhand (7,756 m), in Chamoli's Zanskar range.", source: "Survey of India", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "chaukhamba", name: "Chaukhamba I (7,138 m)", category: "peak", division: "Chamoli", districtId: "chamoli", lat: 30.7497, lng: 79.2911, metricLabel: "Elevation", metricValue: "7,138 m", facts: [{ text: "Four-summit massif (7,138 m) in the Gangotri group overlooking Badrinath and Satopanth.", source: "Survey of India", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "trisul", name: "Trisul I (7,120 m)", category: "peak", division: "Chamoli / Bageshwar", districtId: "chamoli", lat: 30.3128, lng: 79.7769, metricLabel: "Elevation", metricValue: "7,120 m", facts: [{ text: "Three-peaked trident massif (7,120 m) on the southwest rim of Nanda Devi Sanctuary.", source: "Survey of India", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "panchchuli", name: "Panchchuli II (6,903 m)", category: "peak", division: "Pithoragarh", districtId: "pithoragarh", lat: 30.2144, lng: 80.4272, metricLabel: "Elevation", metricValue: "6,903 m", facts: [{ text: "Five snow peaks in Pithoragarh separating Gori Ganga and Darma valleys; highest is 6,903 m.", source: "Survey of India", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "nanda-kot", name: "Nanda Kot (6,861 m)", category: "peak", division: "Pithoragarh / Bageshwar", districtId: "pithoragarh", lat: 30.2806, lng: 80.0672, metricLabel: "Elevation", metricValue: "6,861 m", facts: [{ text: "Prominent Kumaon Himalaya peak (6,861 m) just outside the eastern Nanda Devi Sanctuary rim.", source: "Survey of India", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },

    // 5 Panch Prayags
    { id: "vishnuprayag", name: "Vishnuprayag", category: "prayag", division: "Chamoli", districtId: "chamoli", lat: 30.5625, lng: 79.5753, metricLabel: "Confluence", metricValue: "Alaknanda + Dhauliganga", facts: [{ text: "First Panch Prayag: confluence of Alaknanda and Dhauliganga in Chamoli.", source: "Uttarakhand Tourism", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "nandaprayag", name: "Nandaprayag", category: "prayag", division: "Chamoli", districtId: "chamoli", lat: 30.3322, lng: 79.3153, metricLabel: "Confluence", metricValue: "Alaknanda + Nandakini", facts: [{ text: "Second Panch Prayag: confluence of Alaknanda and Nandakini in Chamoli.", source: "Uttarakhand Tourism", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "karnaprayag", name: "Karnaprayag", category: "prayag", division: "Chamoli", districtId: "chamoli", lat: 30.2586, lng: 79.2189, metricLabel: "Confluence", metricValue: "Alaknanda + Pindar", facts: [{ text: "Third Panch Prayag: confluence of Alaknanda and Pindar River in Chamoli.", source: "Uttarakhand Tourism", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "rudraprayag-conf", name: "Rudraprayag Confluence", category: "prayag", division: "Rudraprayag", districtId: "rudraprayag", lat: 30.2878, lng: 78.9786, metricLabel: "Confluence", metricValue: "Alaknanda + Mandakini", facts: [{ text: "Fourth Panch Prayag: confluence of Alaknanda and Mandakini.", source: "Uttarakhand Tourism", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "devprayag", name: "Devprayag", category: "prayag", division: "Tehri Garhwal", districtId: "tehri-garhwal", lat: 30.1453, lng: 78.5978, metricLabel: "Confluence", metricValue: "Alaknanda + Bhagirathi = Ganga", facts: [{ text: "Fifth Panch Prayag: Alaknanda and Bhagirathi merge here to form the Ganga.", source: "Uttarakhand Tourism", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },

    // 4 Mountain Passes
    { id: "lipulekh-pass", name: "Lipulekh Pass", category: "pass", division: "Pithoragarh", districtId: "pithoragarh", lat: 30.2328, lng: 81.0286, metricLabel: "Route", metricValue: "India–Tibet–Nepal Tri-junction", facts: [{ text: "High Himalayan pass in Pithoragarh linking Kumaon to Tibet (Kailash Mansarovar Yatra route).", source: "Survey of India / MEA", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "mana-pass", name: "Mana Pass (Dungri La)", category: "pass", division: "Chamoli", districtId: "chamoli", lat: 31.0667, lng: 79.4167, metricLabel: "Route", metricValue: "Chamoli – Tibet (China)", facts: [{ text: "High motorable border pass (5,632 m) north of Badrinath in Chamoli linking Uttarakhand to Tibet.", source: "BRO / District Profile", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "niti-pass", name: "Niti Pass", category: "pass", division: "Chamoli", districtId: "chamoli", lat: 30.9667, lng: 79.8667, metricLabel: "Route", metricValue: "Chamoli – Tibet (China)", facts: [{ text: "Ancient Indo-Tibetan trade pass in Chamoli along the Dhauliganga valley.", source: "Uttarakhand Geography Profile", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "kungri-bingri", name: "Kungri-Bingri Pass", category: "pass", division: "Pithoragarh", districtId: "pithoragarh", lat: 30.65, lng: 80.22, metricLabel: "Route", metricValue: "Pithoragarh – Tibet (China)", facts: [{ text: "High Himalayan pass on the Pithoragarh–Tibet border beyond the Johar/Milam sector.", source: "District Administration, Pithoragarh (Peaks and Passes)", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },

    // 5 Lakes
    { id: "naini-lake", name: "Naini Lake", category: "lake", division: "Nainital", districtId: "nainital", lat: 29.3864, lng: 79.4589, metricLabel: "Type", metricValue: "Kidney-shaped Tectonic Lake", facts: [{ text: "Kidney/crescent-shaped freshwater lake in Nainital town, surrounded by seven hills (Sapta-Shring).", source: "Uttarakhand Tourism", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "bhimtal-lake", name: "Bhimtal Lake", category: "lake", division: "Nainital", districtId: "nainital", lat: 29.3417, lng: 79.5500, metricLabel: "Highlight", metricValue: "Largest Lake in Kumaon", facts: [{ text: "Largest lake in the Kumaon lake belt (Nainital district), featuring a central island.", source: "Uttarakhand Tourism", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "sattal-lake", name: "Sattal", category: "lake", division: "Nainital", districtId: "nainital", lat: 29.3483, lng: 79.5317, metricLabel: "Highlight", metricValue: "7 Interconnected Lakes", facts: [{ text: "Cluster of seven interconnected freshwater lakes in dense oak-pine forest near Bhimtal.", source: "Uttarakhand Tourism", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "naukuchiatal-lake", name: "Naukuchiatal", category: "lake", division: "Nainital", districtId: "nainital", lat: 29.3219, lng: 79.5833, metricLabel: "Highlight", metricValue: "Deepest Kumaon Lake (9 Corners)", facts: [{ text: "Nine-cornered lake in Nainital district; deepest lake in the Nainital lake region.", source: "Uttarakhand Tourism", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "roopkund-lake", name: "Roopkund (Mystery Lake)", category: "lake", division: "Chamoli", districtId: "chamoli", lat: 30.2625, lng: 79.7317, metricLabel: "Elevation", metricValue: "~5,029 m Glacial Lake", facts: [{ text: "High-altitude glacial lake in Chamoli famous for ancient skeletal remains.", source: "Uttarakhand Tourism", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },

    // 6 National Parks
    { id: "jim-corbett", name: "Jim Corbett NP (1936)", category: "park", division: "Nainital / Pauri", districtId: "nainital", lat: 29.538, lng: 78.869, metricLabel: "Established", metricValue: "1936 (India's 1st NP)", facts: [{ text: "India's oldest National Park (est. 1936 as Hailey NP); Project Tiger launched here in 1973; Ramganga flows through it.", source: "Uttarakhand Forest Dept.", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "nanda-devi-np", name: "Nanda Devi NP (1982)", category: "park", division: "Chamoli", districtId: "chamoli", lat: 30.43, lng: 79.88, metricLabel: "Status", metricValue: "UNESCO World Heritage", facts: [{ text: "Established 1982 in Chamoli; UNESCO World Heritage Site and core of Nanda Devi Biosphere Reserve.", source: "UNESCO / Forest Dept.", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "valley-of-flowers", name: "Valley of Flowers NP (1982)", category: "park", division: "Chamoli", districtId: "chamoli", lat: 30.728, lng: 79.605, metricLabel: "Status", metricValue: "UNESCO World Heritage", facts: [{ text: "Alpine flower meadow in Chamoli (Pushpawati river valley); UNESCO World Heritage Site.", source: "UNESCO / Forest Dept.", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "rajaji-np", name: "Rajaji NP (1983)", category: "park", division: "Dehradun / Haridwar / Pauri", districtId: "haridwar", lat: 30.05, lng: 78.22, metricLabel: "Status", metricValue: "Tiger & Elephant Reserve", facts: [{ text: "Spans Dehradun, Haridwar, and Pauri Garhwal; named after C. Rajagopalachari.", source: "Uttarakhand Forest Dept.", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "gangotri-np", name: "Gangotri NP (1989)", category: "park", division: "Uttarkashi", districtId: "uttarkashi", lat: 30.9426, lng: 79.1549, metricLabel: "Area", metricValue: "2,390 km² (Largest NP)", facts: [{ text: "Largest National Park in Uttarakhand (2,390 km²) in Uttarkashi; encloses Gaumukh glacier.", source: "Uttarakhand Forest Dept.", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "govind-np", name: "Govind Pashu Vihar NP", category: "park", division: "Uttarkashi", districtId: "uttarkashi", lat: 31.1425, lng: 78.3387, metricLabel: "Highlight", metricValue: "Snow Leopard Project", facts: [{ text: "High-altitude park in Uttarkashi's Tons basin; key site for India's Snow Leopard conservation.", source: "Uttarakhand Forest Dept.", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },

    // Dams & Airports
    { id: "tehri-dam", name: "Tehri Dam (260.5 m)", category: "dam", division: "Tehri Garhwal", districtId: "tehri-garhwal", lat: 30.3778, lng: 78.4806, metricLabel: "Height", metricValue: "260.5 m (Tallest in India)", facts: [{ text: "Tallest dam in India (260.5 m) built at the confluence of Bhagirathi and Bhilangna rivers.", source: "THDC India / CWC", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "jolly-grant", name: "Jolly Grant Airport (DED)", category: "airport", division: "Dehradun", districtId: "dehradun", lat: 30.1897, lng: 78.1803, metricLabel: "IATA", metricValue: "DED (Dehradun)", facts: [{ text: "Primary commercial airport of Garhwal division, located near Dehradun–Rishikesh.", source: "AAI", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] },
    { id: "pantnagar-airport", name: "Pantnagar Airport (PGH)", category: "airport", division: "Udham Singh Nagar", districtId: "udham-singh-nagar", lat: 29.0322, lng: 79.4742, metricLabel: "IATA", metricValue: "PGH (Kumaon)", facts: [{ text: "Primary commercial airport serving Kumaon division, in Udham Singh Nagar.", source: "AAI", status: "Verified", lastChecked: "2026-12-27", nextReview: "2027-12-27" }] }
  ];

  // 50 Verified UKPCS Map Questions (Districts, Rivers, Confluences, Passes, Lakes, Parks, Peaks, Dams, Airports)
  const QUESTIONS = [
    // Districts & Administration (16)
    { id: "q1", topic: "Districts", prompt: "Locate the largest district of Uttarakhand by area (8,030 km²).", answerId: "chamoli", districtId: "chamoli", proof: "Chamoli (HQ: Gopeshwar) covers 8,030 km², ahead of Uttarkashi (8,016 km²).", source: "Uttarakhand State Biodiversity Board", status: "Verified", nextReview: "2027-12-27" },
    { id: "q2", topic: "Districts", prompt: "Locate the smallest district of Uttarakhand by area (1,765.78 km²).", answerId: "champawat", districtId: "champawat", proof: "Champawat in Kumaon division is the smallest district at 1,765.78 km².", source: "District Profile, Champawat", status: "Verified", nextReview: "2027-12-27" },
    { id: "q3", topic: "Districts", prompt: "Locate the only Uttarakhand district bordering both Tibet (China) and Nepal.", answerId: "pithoragarh", districtId: "pithoragarh", proof: "Pithoragarh is the easternmost district and borders both Tibet (China) and Nepal.", source: "Uttarakhand Administrative Map", status: "Verified", nextReview: "2027-12-27" },
    { id: "q4", topic: "Districts", prompt: "Locate the winter capital district of Uttarakhand.", answerId: "dehradun", districtId: "dehradun", proof: "Dehradun is the winter capital; Gairsain (in Chamoli) is the summer capital.", source: "Uttarakhand State Profile", status: "Verified", nextReview: "2027-12-27" },
    { id: "q5", topic: "Districts", prompt: "Locate Uttarakhand's most populous district (Census 2011), where the Ganga enters the plains.", answerId: "haridwar", districtId: "haridwar", proof: "Haridwar is the most populous district (1,890,422 in Census 2011).", source: "Census of India 2011", status: "Verified", nextReview: "2027-12-27" },
    { id: "q6", topic: "Districts", prompt: "Locate the district whose headquarters is New Tehri.", answerId: "tehri-garhwal", districtId: "tehri-garhwal", proof: "New Tehri is the planned headquarters of Tehri Garhwal (4,080 km²).", source: "District Profile, Tehri Garhwal", status: "Verified", nextReview: "2027-12-27" },
    { id: "q7", topic: "Districts", prompt: "Locate the district touching 7 other Uttarakhand districts (maximum in the state).", answerId: "pauri-garhwal", districtId: "pauri-garhwal", proof: "Pauri Garhwal (5,329 km²) touches 7 Uttarakhand districts plus Uttar Pradesh.", source: "Uttarakhand Administrative Map", status: "Verified", nextReview: "2027-12-27" },
    { id: "q8", topic: "Districts", prompt: "Locate the second-largest district (8,016 km²), containing both Gangotri and Yamunotri.", answerId: "uttarkashi", districtId: "uttarkashi", proof: "Uttarkashi (8,016 km²) contains both Gangotri and Yamunotri sources.", source: "District Profile, Uttarkashi", status: "Verified", nextReview: "2027-12-27" },
    { id: "q9", topic: "Districts", prompt: "Locate the Kumaon district founded in 1568 by King Kalyan Chand with the highest sex ratio (1,139).", answerId: "almora", districtId: "almora", proof: "Almora was founded in 1568 and recorded the highest sex ratio (1,139) in Census 2011.", source: "District Profile & Census 2011", status: "Verified", nextReview: "2027-12-27" },
    { id: "q10", topic: "Districts", prompt: "Locate the seat of the Uttarakhand High Court.", answerId: "nainital", districtId: "nainital", proof: "The High Court of Uttarakhand sits in Nainital (Kumaon division).", source: "Uttarakhand High Court", status: "Verified", nextReview: "2027-12-27" },
    { id: "q11", topic: "Districts", prompt: "Locate the southernmost Terai district whose headquarters is Rudrapur.", answerId: "udham-singh-nagar", districtId: "udham-singh-nagar", proof: "Udham Singh Nagar (HQ: Rudrapur) is the Terai agricultural bowl of Kumaon.", source: "District Profile, US Nagar", status: "Verified", nextReview: "2027-12-27" },
    { id: "q12", topic: "Districts", prompt: "Locate the district where the Coolie-Begar abolition pledge was taken at the Saryu–Gomti confluence in 1921.", answerId: "bageshwar", districtId: "bageshwar", proof: "Bageshwar lies at the Saryu–Gomti confluence and hosted the 1921 Coolie-Begar movement.", source: "District Profile, Bageshwar", status: "Verified", nextReview: "2027-12-27" },
    { id: "q13", topic: "Districts", prompt: "Locate the least populous district of Uttarakhand (Census 2011), home to Kedarnath.", answerId: "rudraprayag", districtId: "rudraprayag", proof: "Rudraprayag had the lowest population (242,285) in Census 2011.", source: "Census of India 2011", status: "Verified", nextReview: "2027-12-27" },
    { id: "q14", topic: "Districts", prompt: "Locate the district containing Uttarakhand's summer capital, Gairsain.", answerId: "chamoli", districtId: "chamoli", proof: "Gairsain (Bhararisain) lies in Chamoli district.", source: "Uttarakhand State Profile", status: "Verified", nextReview: "2027-12-27" },
    { id: "q15", topic: "Districts", prompt: "Locate the early capital district of the Chand Dynasty that borders Nepal along the Kali River.", answerId: "champawat", districtId: "champawat", proof: "Champawat was the early Chand capital before Almora and borders Nepal.", source: "Uttarakhand History", status: "Verified", nextReview: "2027-12-27" },
    { id: "q16", topic: "Districts", prompt: "Locate the district where India's first agricultural university (GBPUAT, 1960) was established.", answerId: "udham-singh-nagar", districtId: "udham-singh-nagar", proof: "G. B. Pant University of Agriculture and Technology is at Pantnagar in Udham Singh Nagar.", source: "GBPUAT Profile", status: "Verified", nextReview: "2027-12-27" },

    // Rivers & Panch Prayags (11)
    { id: "q17", topic: "Rivers & Prayags", prompt: "Locate Devprayag, where Alaknanda and Bhagirathi merge to form the Ganga.", answerId: "devprayag", districtId: "tehri-garhwal", proof: "Devprayag in Tehri Garhwal is the fifth Panch Prayag where the Ganga takes its name.", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-27" },
    { id: "q18", topic: "Rivers & Prayags", prompt: "Locate Vishnuprayag, the confluence of Alaknanda and Dhauliganga.", answerId: "vishnuprayag", districtId: "chamoli", proof: "Vishnuprayag in Chamoli is the first of the five Panch Prayags.", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-27" },
    { id: "q19", topic: "Rivers & Prayags", prompt: "Locate Nandaprayag, where the Nandakini joins the Alaknanda.", answerId: "nandaprayag", districtId: "chamoli", proof: "Nandaprayag in Chamoli is the second Panch Prayag (Alaknanda + Nandakini).", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-27" },
    { id: "q20", topic: "Rivers & Prayags", prompt: "Locate Karnaprayag, where the Pindar River merges with the Alaknanda.", answerId: "karnaprayag", districtId: "chamoli", proof: "Karnaprayag in Chamoli is the third Panch Prayag (Alaknanda + Pindar).", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-27" },
    { id: "q21", topic: "Rivers & Prayags", prompt: "Locate the confluence of Alaknanda and Mandakini (fourth Panch Prayag).", answerId: "rudraprayag-conf", districtId: "rudraprayag", proof: "Rudraprayag is the fourth Panch Prayag where Mandakini meets Alaknanda.", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-27" },
    { id: "q22", topic: "Rivers & Prayags", prompt: "Locate India's tallest dam (260.5 m) at the Bhagirathi–Bhilangna confluence.", answerId: "tehri-dam", districtId: "tehri-garhwal", proof: "Tehri Dam (260.5 m) is built at the Bhagirathi–Bhilangna confluence in Tehri Garhwal.", source: "THDC India / CWC", status: "Verified", nextReview: "2027-12-27" },
    { id: "q23", topic: "Rivers & Prayags", prompt: "Locate the district through which the Kali (Sharda) and Gori Ganga rivers flow along the Nepal border.", answerId: "pithoragarh", districtId: "pithoragarh", proof: "Kali (Sharda) forms the eastern border of Pithoragarh; Gori Ganga originates at Milam Glacier.", source: "Uttarakhand Hydrology", status: "Verified", nextReview: "2027-12-27" },
    { id: "q24", topic: "Rivers & Prayags", prompt: "Locate the district containing the Saryu and Gomti river confluence.", answerId: "bageshwar", districtId: "bageshwar", proof: "Bageshwar town sits at the sacred confluence of Saryu and Gomti rivers.", source: "District Profile, Bageshwar", status: "Verified", nextReview: "2027-12-27" },
    { id: "q25", topic: "Rivers & Prayags", prompt: "Locate the district where the Tons River (largest tributary of Yamuna) drains the western border.", answerId: "dehradun", districtId: "dehradun", proof: "Tons joins the Yamuna near Dakpathar/Kalsi in Dehradun district.", source: "Uttarakhand Hydrology", status: "Verified", nextReview: "2027-12-27" },
    { id: "q26", topic: "Rivers & Prayags", prompt: "Locate the district where the Bhagirathi originates at Gaumukh (Gangotri Glacier).", answerId: "uttarkashi", districtId: "uttarkashi", proof: "Gaumukh (Gangotri Glacier) lies in Uttarkashi district.", source: "Uttarakhand Geography", status: "Verified", nextReview: "2027-12-27" },
    { id: "q27", topic: "Rivers & Prayags", prompt: "Locate the district containing the Ramganga (Kalagarh) Dam, where the West Ramganga leaves the hills.", answerId: "pauri-garhwal", districtId: "pauri-garhwal", proof: "The Ramganga (Kalagarh) Dam is in Pauri Garhwal, inside Corbett, about 3 km upstream of Kalagarh.", source: "Ramganga Dam profile / district boundary map", status: "Verified", nextReview: "2027-12-27" },

    // Mountain Passes (5)
    { id: "q28", topic: "Passes", prompt: "Locate Lipulekh Pass on the India–Tibet–Nepal tri-junction (Kailash Mansarovar route).", answerId: "lipulekh-pass", districtId: "pithoragarh", proof: "Lipulekh Pass lies in eastern Pithoragarh on the Kailash Mansarovar pilgrimage route.", source: "Survey of India / MEA", status: "Verified", nextReview: "2027-12-27" },
    { id: "q29", topic: "Passes", prompt: "Locate Mana Pass (Dungri La), the high border pass north of Badrinath.", answerId: "mana-pass", districtId: "chamoli", proof: "Mana Pass (5,632 m) connects Chamoli district to Tibet (China).", source: "BRO / District Profile", status: "Verified", nextReview: "2027-12-27" },
    { id: "q30", topic: "Passes", prompt: "Locate Niti Pass, the historic Indo-Tibetan trade pass in the Dhauliganga valley.", answerId: "niti-pass", districtId: "chamoli", proof: "Niti Pass lies in northern Chamoli along the Dhauliganga valley.", source: "Uttarakhand Geography", status: "Verified", nextReview: "2027-12-27" },
    { id: "q31", topic: "Passes", prompt: "Locate Kungri-Bingri Pass on the high Pithoragarh–Tibet border.", answerId: "kungri-bingri", districtId: "pithoragarh", proof: "Kungri-Bingri is a high mountain pass between Pithoragarh and Tibet, beyond the Johar valley.", source: "District Administration, Pithoragarh (Peaks and Passes)", status: "Verified", nextReview: "2027-12-27" },
    { id: "q32", topic: "Passes", prompt: "Locate the district that hosts both Mana Pass and Niti Pass.", answerId: "chamoli", districtId: "chamoli", proof: "Both Mana Pass and Niti Pass connect Chamoli district with Tibet.", source: "Uttarakhand Geography", status: "Verified", nextReview: "2027-12-27" },

    // Lakes (6)
    { id: "q33", topic: "Lakes", prompt: "Locate Naini Lake, the crescent-shaped lake surrounded by seven hills.", answerId: "naini-lake", districtId: "nainital", proof: "Naini Lake is the centerpiece of Nainital town in Kumaon.", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-27" },
    { id: "q34", topic: "Lakes", prompt: "Locate Bhimtal Lake, the largest lake in Kumaon with a central island.", answerId: "bhimtal-lake", districtId: "nainital", proof: "Bhimtal in Nainital district is the largest lake in the Kumaon lake belt.", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-27" },
    { id: "q35", topic: "Lakes", prompt: "Locate Sattal, the cluster of seven interconnected freshwater lakes.", answerId: "sattal-lake", districtId: "nainital", proof: "Sattal is a group of seven interconnected lakes near Bhimtal in Nainital.", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-27" },
    { id: "q36", topic: "Lakes", prompt: "Locate Naukuchiatal, the deepest nine-cornered lake of the Nainital region.", answerId: "naukuchiatal-lake", districtId: "nainital", proof: "Naukuchiatal ('nine-cornered lake') is the deepest lake in the Nainital lake belt.", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-27" },
    { id: "q37", topic: "Lakes", prompt: "Locate Roopkund, the high-altitude glacial 'Mystery Lake' (~5,029 m).", answerId: "roopkund-lake", districtId: "chamoli", proof: "Roopkund is a high-altitude glacial lake located in Chamoli district.", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-27" },
    { id: "q38", topic: "Lakes", prompt: "Locate the 'Lake District of India' containing Naini, Bhimtal, Sattal, and Naukuchiatal.", answerId: "nainital", districtId: "nainital", proof: "Nainital district is widely called the Lake District of Uttarakhand/India.", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-27" },

    // National Parks (6)
    { id: "q39", topic: "National Parks", prompt: "Locate India's oldest National Park (est. 1936), where Project Tiger was launched in 1973.", answerId: "jim-corbett", districtId: "nainital", proof: "Jim Corbett National Park (est. 1936 as Hailey NP) spans Nainital and Pauri Garhwal.", source: "Uttarakhand Forest Dept.", status: "Verified", nextReview: "2027-12-27" },
    { id: "q40", topic: "National Parks", prompt: "Locate Gangotri National Park (2,390 km²), the largest National Park in Uttarakhand.", answerId: "gangotri-np", districtId: "uttarkashi", proof: "Gangotri NP (est. 1989) in Uttarkashi is Uttarakhand's largest National Park.", source: "Uttarakhand Forest Dept.", status: "Verified", nextReview: "2027-12-27" },
    { id: "q41", topic: "National Parks", prompt: "Locate Valley of Flowers National Park, the UNESCO alpine meadow in the Pushpawati valley.", answerId: "valley-of-flowers", districtId: "chamoli", proof: "Valley of Flowers NP (est. 1982) in Chamoli is a UNESCO World Heritage Site.", source: "UNESCO / Forest Dept.", status: "Verified", nextReview: "2027-12-27" },
    { id: "q42", topic: "National Parks", prompt: "Locate Nanda Devi National Park, core zone of the UNESCO Biosphere Reserve.", answerId: "nanda-devi-np", districtId: "chamoli", proof: "Nanda Devi NP (est. 1982) lies in Chamoli around Nanda Devi peak.", source: "UNESCO / Forest Dept.", status: "Verified", nextReview: "2027-12-27" },
    { id: "q43", topic: "National Parks", prompt: "Locate Rajaji National Park, spanning Dehradun, Haridwar, and Pauri Garhwal.", answerId: "rajaji-np", districtId: "haridwar", proof: "Rajaji NP (est. 1983) is named after C. Rajagopalachari and protects Asian elephants and tigers.", source: "Uttarakhand Forest Dept.", status: "Verified", nextReview: "2027-12-27" },
    { id: "q44", topic: "National Parks", prompt: "Locate Govind Pashu Vihar National Park, key Snow Leopard sanctuary in the Tons basin.", answerId: "govind-np", districtId: "uttarkashi", proof: "Govind Pashu Vihar NP lies in northern Uttarkashi and anchors Snow Leopard conservation.", source: "Uttarakhand Forest Dept.", status: "Verified", nextReview: "2027-12-27" },

    // Peaks & Airports (6)
    { id: "q45", topic: "Peaks & Airports", prompt: "Locate Nanda Devi (7,817 m), the highest peak entirely within Uttarakhand.", answerId: "nanda-devi", districtId: "chamoli", proof: "Nanda Devi (7,817 m) is in Chamoli district.", source: "Survey of India", status: "Verified", nextReview: "2027-12-27" },
    { id: "q46", topic: "Peaks & Airports", prompt: "Locate Kamet (7,756 m), Uttarakhand's second-highest peak in the Zanskar range.", answerId: "kamet", districtId: "chamoli", proof: "Kamet (7,756 m) rises in northern Chamoli near the Tibet border.", source: "Survey of India", status: "Verified", nextReview: "2027-12-27" },
    { id: "q47", topic: "Peaks & Airports", prompt: "Locate Panchchuli II (6,903 m), the five-summit massif in Pithoragarh.", answerId: "panchchuli", districtId: "pithoragarh", proof: "Panchchuli lies in Pithoragarh between Gori Ganga and Darma valleys.", source: "Survey of India", status: "Verified", nextReview: "2027-12-27" },
    { id: "q48", topic: "Peaks & Airports", prompt: "Locate Trisul I (7,120 m), the trident-shaped massif on Nanda Devi's southwest rim.", answerId: "trisul", districtId: "chamoli", proof: "Trisul I (7,120 m) stands on the Chamoli–Bageshwar border.", source: "Survey of India", status: "Verified", nextReview: "2027-12-27" },
    { id: "q49", topic: "Peaks & Airports", prompt: "Locate Jolly Grant Airport (DED), the main commercial airport of Garhwal.", answerId: "jolly-grant", districtId: "dehradun", proof: "Jolly Grant Airport (DED) serves Dehradun and Rishikesh.", source: "AAI", status: "Verified", nextReview: "2027-12-27" },
    { id: "q50", topic: "Peaks & Airports", prompt: "Locate Pantnagar Airport (PGH), the primary commercial airport of Kumaon.", answerId: "pantnagar-airport", districtId: "udham-singh-nagar", proof: "Pantnagar Airport (PGH) is in Udham Singh Nagar district.", source: "AAI", status: "Verified", nextReview: "2027-12-27" },
    // Map 1: Rivers & Drainage (Verified Origins, Systems & Districts Crossed)
    { id: "q51", topic: "Rivers & Prayags", prompt: "Locate the district where the Yamuna River originates at Yamunotri Glacier (Bandarpunch).", answerId: "uttarkashi", districtId: "uttarkashi", proof: "Yamuna originates from Yamunotri Glacier on the SW slopes of Bandarpunch in Uttarkashi district.", source: "NMCG (nmcg.nic.in)", status: "Verified", nextReview: "2027-12-29" },
    { id: "q52", topic: "Rivers & Prayags", prompt: "Locate the district where the Bhilangna River rises from Khatling Glacier before meeting Bhagirathi.", answerId: "tehri-garhwal", districtId: "tehri-garhwal", proof: "Bhilangna originates from Khatling Glacier in Tehri Garhwal and joins Bhagirathi at Old Tehri (Tehri Dam).", source: "NMCG (nmcg.nic.in)", status: "Verified", nextReview: "2027-12-29" },
    { id: "q53", topic: "Rivers & Prayags", prompt: "Locate the district where the Mandakini River originates from Chorabari Glacier near Kedarnath.", answerId: "rudraprayag", districtId: "rudraprayag", proof: "Mandakini originates from Chorabari Glacier near Kedarnath and joins Alaknanda at Rudraprayag.", source: "NMCG (nmcg.nic.in)", status: "Verified", nextReview: "2027-12-29" },
    { id: "q54", topic: "Rivers & Prayags", prompt: "Locate the district where the Gori Ganga originates from Milam Glacier and joins Kali at Jauljibi.", answerId: "pithoragarh", districtId: "pithoragarh", proof: "Gori Ganga rises at Milam Glacier (Munsyari) and merges with Kali River at Jauljibi in Pithoragarh.", source: "District Profile Pithoragarh", status: "Verified", nextReview: "2027-12-29" },
    { id: "q55", topic: "Rivers & Prayags", prompt: "Locate the district where the Pindar River originates from Pindari Glacier before flowing toward Karnaprayag.", answerId: "bageshwar", districtId: "bageshwar", proof: "Pindar River rises from Pindari Glacier in Bageshwar and joins Alaknanda at Karnaprayag (Chamoli).", source: "NMCG (nmcg.nic.in)", status: "Verified", nextReview: "2027-12-29" },
    { id: "q56", topic: "Rivers & Prayags", prompt: "Locate the district where the Tons River (largest tributary of Yamuna by volume) joins the Yamuna near Kalsi.", answerId: "dehradun", districtId: "dehradun", proof: "Tons joins Yamuna below Kalsi in Dehradun district, carrying more water than the Yamuna itself.", source: "Uttarakhand Geography Profile", status: "Verified", nextReview: "2027-12-29" },
    { id: "q57", topic: "Rivers & Prayags", prompt: "Locate the district where the Kali (Sharda) River enters the plains at Tanakpur.", answerId: "champawat", districtId: "champawat", proof: "Kali River forms the India–Nepal border and enters the plains as Sharda at Tanakpur in Champawat.", source: "Survey of India / UK Profile", status: "Verified", nextReview: "2027-12-29" },
    { id: "q58", topic: "Rivers & Prayags", prompt: "Locate the district where the Alaknanda originates from the Satopanth and Bhagirath Kharak glaciers.", answerId: "chamoli", districtId: "chamoli", proof: "Alaknanda originates from Satopanth and Bhagirath Kharak glaciers in Chamoli district.", source: "NMCG (nmcg.nic.in)", status: "Verified", nextReview: "2027-12-29" },
    // Verified Glaciers, Protected Areas, Dams, Economy, Movements, Temples, Fairs, Tribes & Polity (q59–q85)
    { id: "q59", topic: "Glaciers", prompt: "Locate the district containing Milam Glacier, the largest glacier in Kumaon and source of Gori Ganga.", answerId: "pithoragarh", districtId: "pithoragarh", proof: "Milam Glacier (~16 km) lies in Munsyari tehsil, Pithoragarh, and feeds the Gori Ganga.", source: "GSI / District Profile Pithoragarh", status: "Verified", nextReview: "2027-12-29" },
    { id: "q60", topic: "Glaciers", prompt: "Locate the district containing Pindari and Kafni glaciers on Nanda Devi's southern flank.", answerId: "bageshwar", districtId: "bageshwar", proof: "Pindari and Kafni glaciers lie in Bageshwar district; Pindari feeds the Pindar River.", source: "GSI / District Profile Bageshwar", status: "Verified", nextReview: "2027-12-29" },
    { id: "q61", topic: "Glaciers", prompt: "Locate the district containing Khatling Glacier, the origin of the Bhilangna River.", answerId: "tehri-garhwal", districtId: "tehri-garhwal", proof: "Khatling Glacier lies in Tehri Garhwal and feeds the Bhilangna River.", source: "GSI / UK Tourism", status: "Verified", nextReview: "2027-12-29" },
    { id: "q62", topic: "National Parks", prompt: "Locate the district containing Asan Conservation Reserve, Uttarakhand's first Ramsar Wetland Site (2020).", answerId: "dehradun", districtId: "dehradun", proof: "Asan Conservation Reserve (est. 2005) at the Asan–Yamuna confluence in Dehradun became Uttarakhand's 1st Ramsar Site in 2020.", source: "UK Forest Dept. / Ramsar", status: "Verified", nextReview: "2027-12-29" },
    { id: "q63", topic: "National Parks", prompt: "Locate the district containing Askot Musk Deer Wildlife Sanctuary (est. 1986).", answerId: "pithoragarh", districtId: "pithoragarh", proof: "Askot WLS (599.9 km²) in Pithoragarh is dedicated to conserving the Himalayan Musk Deer.", source: "UK Forest Dept.", status: "Verified", nextReview: "2027-12-29" },
    { id: "q64", topic: "National Parks", prompt: "Locate the district containing Jhilmil Jheel Conservation Reserve, habitat of the Swamp Deer (Barasingha).", answerId: "haridwar", districtId: "haridwar", proof: "Jhilmil Jheel CR (est. 2005) lies in Haridwar along the Ganga floodplains.", source: "UK Forest Dept.", status: "Verified", nextReview: "2027-12-29" },
    { id: "q65", topic: "National Parks", prompt: "Locate the district containing Binsar Wildlife Sanctuary, former summer capital of the Chand rulers.", answerId: "almora", districtId: "almora", proof: "Binsar WLS (est. 1988) lies in Almora district.", source: "UK Forest Dept.", status: "Verified", nextReview: "2027-12-29" },
    { id: "q66", topic: "National Parks", prompt: "Kedarnath Wildlife Sanctuary (975 km²) spans two districts. Locate the one that also has the Kedarnath shrine.", answerId: "rudraprayag", districtId: "rudraprayag", proof: "Kedarnath WLS (est. 1972) spans Rudraprayag and Chamoli to protect the Himalayan Musk Deer.", source: "UK Forest Dept.", status: "Verified", nextReview: "2027-12-29" },
    { id: "q67", topic: "Economy & Polity", prompt: "Locate the district hosting SIIDCUL IIE Pantnagar (major automobile hub) and Sitarganj industrial estate.", answerId: "udham-singh-nagar", districtId: "udham-singh-nagar", proof: "Udham Singh Nagar hosts SIIDCUL Pantnagar, Sitarganj, and Kashipur industrial estates.", source: "SIIDCUL Uttarakhand", status: "Verified", nextReview: "2027-12-29" },
    { id: "q68", topic: "Economy & Polity", prompt: "Locate the district hosting BHEL Ranipur and SIIDCUL Haridwar.", answerId: "haridwar", districtId: "haridwar", proof: "Haridwar hosts BHEL Ranipur and SIIDCUL IIE Haridwar (pharma, FMCG, heavy electricals).", source: "SIIDCUL Uttarakhand", status: "Verified", nextReview: "2027-12-29" },
    { id: "q69", topic: "Economy & Polity", prompt: "Locate the district where the Jamrani Multipurpose Dam Project is under construction on the Gaula River.", answerId: "nainital", districtId: "nainital", proof: "Jamrani Dam on the Gaula River near Kathgodam/Haldwani is in Nainital district.", source: "CWC / UK Irrigation", status: "Verified", nextReview: "2027-12-29" },
    { id: "q70", topic: "Economy & Polity", prompt: "Locate the district with major Magnesite and Soapstone (Jhiroli/Kanda) reserves.", answerId: "bageshwar", districtId: "bageshwar", proof: "Bageshwar (Jhiroli/Kanda), Almora, and Pithoragarh hold major magnesite and soapstone reserves.", source: "GSI / IBM", status: "Verified", nextReview: "2027-12-29" },
    { id: "q71", topic: "Economy & Polity", prompt: "Locate the district hosting Kathgodam Railway Station (opened 1884), the broad-gauge gateway to Kumaon.", answerId: "nainital", districtId: "nainital", proof: "Kathgodam (KGM) in Nainital district is the historic rail terminus for Kumaon.", source: "Indian Railways (NER)", status: "Verified", nextReview: "2027-12-29" },
    { id: "q72", topic: "Movements", prompt: "Locate the district where Gaura Devi led the Chipko Movement at Reni village (26 March 1974).", answerId: "chamoli", districtId: "chamoli", proof: "Both Mandal (1973, Chandi Prasad Bhatt) and Reni (1974, Gaura Devi) Chipko sites are in Chamoli.", source: "FAO / Uttarakhand History", status: "Verified", nextReview: "2027-12-29" },
    { id: "q73", topic: "Movements", prompt: "Locate the district associated with the Dola-Palki Movement led by Jayanand Bharti for Shilpkar social equality.", answerId: "pauri-garhwal", districtId: "pauri-garhwal", proof: "Jayanand Bharti led the Dola-Palki movement in Garhwal (Pauri Garhwal) during the 1920s–30s.", source: "Uttarakhand History", status: "Verified", nextReview: "2027-12-29" },
    { id: "q74", topic: "Movements", prompt: "Locate the district where the 1930 Tilari (Rawain) forest-rights firing occurred on the Yamuna bank.", answerId: "uttarkashi", districtId: "uttarkashi", proof: "Tilari Kand (30 May 1930) took place in Rawain (present-day Uttarkashi district).", source: "Uttarakhand History", status: "Verified", nextReview: "2027-12-29" },
    { id: "q75", topic: "Movements", prompt: "Locate the district where the 1 September 1994 Khatima firing occurred during the Uttarakhand Statehood Movement.", answerId: "udham-singh-nagar", districtId: "udham-singh-nagar", proof: "Khatima lies in Udham Singh Nagar; the 1 Sep 1994 firing was a turning point in the statehood movement.", source: "Uttarakhand Statehood History", status: "Verified", nextReview: "2027-12-29" },
    { id: "q76", topic: "Movements", prompt: "Locate the district where the 2 September 1994 Mussoorie Jhula Ghar firing occurred.", answerId: "dehradun", districtId: "dehradun", proof: "Mussoorie lies in Dehradun district; firing occurred on 2 September 1994.", source: "Uttarakhand Statehood History", status: "Verified", nextReview: "2027-12-29" },
    { id: "q77", topic: "Temples & Fairs", prompt: "Locate the district hosting Tungnath (highest Shiva temple in the world) and Kedarnath.", answerId: "rudraprayag", districtId: "rudraprayag", proof: "Kedarnath, Madmaheshwar, and Tungnath (3 of the Panch Kedar) lie in Rudraprayag district.", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-29" },
    { id: "q78", topic: "Temples & Fairs", prompt: "Locate the district hosting Kalpeshwar (the only Panch Kedar open year-round) and Badrinath.", answerId: "chamoli", districtId: "chamoli", proof: "Badrinath, Rudranath, and Kalpeshwar lie in Chamoli district.", source: "Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-29" },
    { id: "q79", topic: "Temples & Fairs", prompt: "Locate the district hosting Jageshwar Dham, the Katyuri-era cluster of 124+ ancient stone temples.", answerId: "almora", districtId: "almora", proof: "Jageshwar Dham lies in Almora district amid dense deodar forest.", source: "ASI / Uttarakhand Tourism", status: "Verified", nextReview: "2027-12-29" },
    { id: "q80", topic: "Temples & Fairs", prompt: "Locate the district hosting the annual Devi Dhura Bagwal Mela (Barahi Devi Temple) on Raksha Bandhan.", answerId: "champawat", districtId: "champawat", proof: "Devi Dhura Bagwal Mela is celebrated in Champawat district.", source: "District Profile Champawat", status: "Verified", nextReview: "2027-12-29" },
    { id: "q81", topic: "Temples & Fairs", prompt: "Locate the district hosting the historic Jauljibi Mela (started 1914) at the Kali–Gori Ganga confluence.", answerId: "pithoragarh", districtId: "pithoragarh", proof: "Jauljibi Mela takes place every November at the Kali–Gori Ganga confluence in Pithoragarh.", source: "District Profile Pithoragarh", status: "Verified", nextReview: "2027-12-29" },
    { id: "q82", topic: "Economy & Polity", prompt: "Locate the district whose Lok Sabha seat is the ONLY SC-reserved Parliamentary constituency in Uttarakhand.", answerId: "almora", districtId: "almora", proof: "03-Almora (SC) has been Uttarakhand's sole SC-reserved Lok Sabha seat since 2009.", source: "Election Commission of India", status: "Verified", nextReview: "2027-12-29" },
    { id: "q83", topic: "Economy & Polity", prompt: "Locate the district containing Chakrata, one of Uttarakhand's two ST-reserved Assembly seats (Jaunsar-Bawar).", answerId: "dehradun", districtId: "dehradun", proof: "Chakrata (Dehradun) and Nanakmatta (Udham Singh Nagar) are Uttarakhand's 2 ST-reserved Vidhan Sabha seats.", source: "Election Commission of India", status: "Verified", nextReview: "2027-12-29" },
    { id: "q84", topic: "Economy & Polity", prompt: "Locate the district with the highest number of development blocks (15 out of 95) in Uttarakhand.", answerId: "pauri-garhwal", districtId: "pauri-garhwal", proof: "Pauri Garhwal has 15 development blocks (highest), while Rudraprayag and Bageshwar have 3 each (lowest).", source: "UK Rural Development Dept.", status: "Verified", nextReview: "2027-12-29" },
    { id: "q85", topic: "Economy & Polity", prompt: "Locate the district where the Raji (Vanrawat) PVTG tribe is primarily concentrated.", answerId: "pithoragarh", districtId: "pithoragarh", proof: "Raji (PVTG), the smallest Scheduled Tribe of Uttarakhand, lives primarily in Pithoragarh and Champawat.", source: "Census 2011 / UK Tribal Welfare", status: "Verified", nextReview: "2027-12-29" }
  ];

  // 18 Verified Match Pairs (Match mode picks 6 at random each round)
  const MATCH_PAIRS = [
    { id: "m1", clue: "Largest district (8,030 km²)", targetName: "Chamoli", locId: "chamoli" },
    { id: "m2", clue: "Smallest district (1,765.78 km²)", targetName: "Champawat", locId: "champawat" },
    { id: "m3", clue: "Alaknanda + Bhagirathi = Ganga", targetName: "Devprayag", locId: "devprayag" },
    { id: "m4", clue: "Alaknanda + Dhauliganga", targetName: "Vishnuprayag", locId: "vishnuprayag" },
    { id: "m5", clue: "Alaknanda + Pindar River", targetName: "Karnaprayag", locId: "karnaprayag" },
    { id: "m6", clue: "Alaknanda + Mandakini", targetName: "Rudraprayag", locId: "rudraprayag-conf" },
    { id: "m7", clue: "India's tallest dam (260.5 m)", targetName: "Tehri Dam", locId: "tehri-dam" },
    { id: "m8", clue: "India's oldest National Park (1936)", targetName: "Jim Corbett NP", locId: "jim-corbett" },
    { id: "m9", clue: "Largest NP in Uttarakhand (2,390 km²)", targetName: "Gangotri NP", locId: "gangotri-np" },
    { id: "m10", clue: "UNESCO alpine flower meadow", targetName: "Valley of Flowers NP", locId: "valley-of-flowers" },
    { id: "m11", clue: "Kailash Mansarovar border pass", targetName: "Lipulekh Pass", locId: "lipulekh-pass" },
    { id: "m12", clue: "High pass north of Badrinath (Dungri La)", targetName: "Mana Pass", locId: "mana-pass" },
    { id: "m13", clue: "Largest lake in Kumaon (central island)", targetName: "Bhimtal Lake", locId: "bhimtal-lake" },
    { id: "m14", clue: "Deepest nine-cornered Kumaon lake", targetName: "Naukuchiatal", locId: "naukuchiatal-lake" },
    { id: "m15", clue: "High-altitude glacial 'Mystery Lake'", targetName: "Roopkund", locId: "roopkund-lake" },
    { id: "m16", clue: "Highest peak entirely in Uttarakhand (7,817 m)", targetName: "Nanda Devi", locId: "nanda-devi" },
    { id: "m17", clue: "Only district bordering China & Nepal", targetName: "Pithoragarh", locId: "pithoragarh" },
    { id: "m18", clue: "Touches 7 Uttarakhand districts (Max)", targetName: "Pauri Garhwal", locId: "pauri-garhwal" },
    { id: "m19", clue: "Gori Ganga originates from Milam Glacier", targetName: "Pithoragarh", locId: "pithoragarh" },
    { id: "m20", clue: "Bhilangna rises from Khatling Glacier", targetName: "Tehri Garhwal", locId: "tehri-garhwal" },
    { id: "m21", clue: "Mandakini rises from Chorabari Glacier", targetName: "Rudraprayag", locId: "rudraprayag" },
    { id: "m22", clue: "Tons joins Yamuna below Kalsi", targetName: "Dehradun", locId: "dehradun" },
    { id: "m23", clue: "Chipko Reni Village (1974, Gaura Devi)", targetName: "Chamoli", locId: "chamoli" },
    { id: "m24", clue: "Coolie-Begar Abolition (14 Jan 1921)", targetName: "Bageshwar", locId: "bageshwar" },
    { id: "m25", clue: "Uttarakhand's 1st Ramsar Site (Asan CR)", targetName: "Dehradun", locId: "dehradun" },
    { id: "m26", clue: "Only SC-Reserved Lok Sabha Seat", targetName: "Almora", locId: "almora" },
    { id: "m27", clue: "Devi Dhura Bagwal Mela (Barahi Devi)", targetName: "Champawat", locId: "champawat" },
    { id: "m28", clue: "Jauljibi Trade Fair (Kali + Gori Ganga)", targetName: "Pithoragarh", locId: "pithoragarh" },
    { id: "m29", clue: "Tungnath — Highest Shiva Temple", targetName: "Rudraprayag", locId: "rudraprayag" },
    { id: "m30", clue: "SIIDCUL Pantnagar & Nanakmatta (ST)", targetName: "Udham Singh Nagar", locId: "udham-singh-nagar" },
    { id: "m31", clue: "Jhilmil Jheel CR (Swamp Deer) & BHEL", targetName: "Haridwar", locId: "haridwar" },
    { id: "m32", clue: "Jamrani Dam & Kathgodam Railhead", targetName: "Nainital", locId: "nainital" },
    { id: "m33", clue: "15 Development Blocks (Highest in UK)", targetName: "Pauri Garhwal", locId: "pauri-garhwal" },
    { id: "m34", clue: "Tilari Kand (1930) & Gangotri Glacier", targetName: "Uttarkashi", locId: "uttarkashi" }
  ];

  // Shared Uttarakhand GeoJSON CDN mirrors + Canvas Mask Helper
  const UK_GEOJSON_URLS = [
    "https://cdn.jsdelivr.net/gh/shuklaneerajdev/IndiaStateTopojsonFiles@master/Uttarakhand.geojson",
    "https://cdn.jsdelivr.net/gh/udit-001/india-maps-data@main/geojson/states/uttarakhand.geojson",
    "https://raw.githubusercontent.com/shuklaneerajdev/IndiaStateTopojsonFiles/master/Uttarakhand.geojson"
  ];

  const UK_FALLBACK_POLY = [[
    [31.46,78.15],[31.43,78.80],[31.22,79.15],[31.02,79.48],[30.86,79.90],[30.65,80.22],
    [30.35,80.68],[30.23,81.03],[29.85,80.82],[29.55,80.42],[29.15,80.24],[28.88,80.08],
    [28.74,79.95],[28.85,79.45],[29.02,79.05],[29.22,78.75],[29.58,78.52],[29.75,78.18],
    [29.95,77.78],[30.32,77.58],[30.65,77.72],[31.05,77.82],[31.46,78.15]
  ]];

  async function fetchUttarakhandGeoJSON() {
    try { // official district outlines shipped with the site
      const own = await fetch("./shapes/districts.geojson");
      if (own.ok) { const j = await own.json(); if (j && j.features && j.features.length === 13) return j; }
    } catch (e) {}
    try {
      const cached = localStorage.getItem("ukpcs_uk_geojson_v1");
      if (cached && cached.length > 5000) {
        const parsed = JSON.parse(cached);
        if (parsed && (parsed.features || parsed.geometries || parsed.geometry)) return parsed;
      }
    } catch (e) {}
    for (let i = 0; i < UK_GEOJSON_URLS.length; i++) {
      try {
        const res = await fetch(UK_GEOJSON_URLS[i]);
        if (!res.ok) continue;
        const data = await res.json();
        if (data && (data.features || data.geometries || data.geometry)) {
          try { localStorage.setItem("ukpcs_uk_geojson_v1", JSON.stringify(data)); } catch (e) {}
          return data;
        }
      } catch (e) {}
    }
    throw new Error("All GeoJSON mirrors failed");
  }

  function extractGeoRings(geojson) {
    const rings = [];
    (geojson && geojson.features || []).forEach(function (feat) {
      const g = feat && feat.geometry;
      if (!g) return;
      if (g.type === "Polygon" && g.coordinates && g.coordinates[0]) {
        rings.push(g.coordinates[0].map(function (c) { return [c[1], c[0]]; }));
      } else if (g.type === "MultiPolygon" && g.coordinates) {
        g.coordinates.forEach(function (poly) {
          if (poly && poly[0]) rings.push(poly[0].map(function (c) { return [c[1], c[0]]; }));
        });
      }
    });
    return rings;
  }

  function extractRingsFromGeoLayer(gLayer) {
    const rings = [];
    function collect(arr) {
      if (!Array.isArray(arr) || !arr.length) return;
      if (arr[0] && typeof arr[0].lat === "number" && typeof arr[0].lng === "number") {
        rings.push(arr.map(function (ll) { return [ll.lat, ll.lng]; }));
      } else if (Array.isArray(arr[0])) {
        if (arr[0][0] && typeof arr[0][0].lat === "number") {
          rings.push(arr[0].map(function (ll) { return [ll.lat, ll.lng]; }));
        } else {
          arr.forEach(collect);
        }
      }
    }
    if (gLayer && gLayer.eachLayer) {
      gLayer.eachLayer(function (ly) {
        if (ly && ly.getLatLngs) collect(ly.getLatLngs());
      });
    }
    return rings;
  }

  function createUKMaskLayer(L, initialRings) {
    const Cls = L.Layer.extend({
      initialize: function (rings) {
        this._rings = rings && rings.length ? rings : UK_FALLBACK_POLY;
        this._fillColor = document.documentElement.getAttribute("data-theme") === "dark" ? "#12151c" : "#e4e8ee";
        this._strokeColor = document.documentElement.getAttribute("data-theme") === "dark" ? "#cbd5e1" : "#0f172a";
      },
      setRings: function (rings) {
        if (rings && rings.length) this._rings = rings;
        this._draw();
      },
      setStyle: function (opts) {
        if (opts && opts.fillColor) this._fillColor = opts.fillColor;
        if (opts && opts.strokeColor) this._strokeColor = opts.strokeColor;
        this._draw();
      },
      onAdd: function (m) {
        this._map = m;
        const pane = m.getPane("ukMaskPane");
        this._canvas = document.createElement("canvas");
        this._canvas.style.position = "absolute";
        this._canvas.style.top = "0";
        this._canvas.style.left = "0";
        this._canvas.style.pointerEvents = "none";
        this._canvas.classList.add("leaflet-zoom-animated"); // grows and shrinks together with the map
        pane.appendChild(this._canvas);
        m.on("zoomanim", this._zoomWithMap, this);
        m.on("move zoom viewreset resize zoomend moveend", this._draw, this);
        this._draw();
      },
      onRemove: function (m) {
        m.off("zoomanim", this._zoomWithMap, this);
        m.off("move zoom viewreset resize zoomend moveend", this._draw, this);
        if (this._canvas && this._canvas.parentNode) this._canvas.parentNode.removeChild(this._canvas);
      },
      _zoomWithMap: function (e) {
        const corner = this._map.containerPointToLatLng([0, 0]);
        L.DomUtil.setTransform(this._canvas, this._map._latLngToNewLayerPoint(corner, e.zoom, e.center), this._map.getZoomScale(e.zoom));
      },
      _draw: function () {
        if (!this._map || !this._canvas) return;
        this._canvas.style.boxShadow = "0 0 0 6000px " + this._fillColor; // keeps the outside covered while zooming out
        const size = this._map.getSize();
        if (!size.x || !size.y) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const topLeft = this._map.containerPointToLayerPoint([0, 0]);
        L.DomUtil.setPosition(this._canvas, topLeft);
        this._canvas.style.width = size.x + "px";
        this._canvas.style.height = size.y + "px";
        if (this._canvas.width !== Math.round(size.x * dpr) || this._canvas.height !== Math.round(size.y * dpr)) {
          this._canvas.width = Math.round(size.x * dpr);
          this._canvas.height = Math.round(size.y * dpr);
        }
        const ctx = this._canvas.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalCompositeOperation = "source-over";
        ctx.clearRect(0, 0, size.x, size.y);
        ctx.fillStyle = this._fillColor;
        ctx.fillRect(0, 0, size.x, size.y);
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "#000";
        for (let i = 0; i < this._rings.length; i++) {
          const ring = this._rings[i];
          if (!ring || ring.length < 3) continue;
          ctx.beginPath();
          for (let j = 0; j < ring.length; j++) {
            const pt = this._map.latLngToContainerPoint(ring[j]);
            if (j === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = this._strokeColor;
        ctx.lineWidth = 2.0;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        for (let i = 0; i < this._rings.length; i++) {
          const ring = this._rings[i];
          if (!ring || ring.length < 3) continue;
          ctx.beginPath();
          for (let j = 0; j < ring.length; j++) {
            const pt = this._map.latLngToContainerPoint(ring[j]);
            if (j === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
    });
    return new Cls(initialRings);
  }


  // Feature 2: Creator-Approved Bilingual Mnemonics (Hindi & English — never alters or oversimplifies facts)
  const MNEMONICS = [
    {
      id: "mn-panch-prayag",
      targetIds: ["vishnuprayag", "nandaprayag", "karnaprayag", "rudraprayag-conf", "devprayag", "chamoli", "rudraprayag", "tehri-garhwal"],
      title_en: "Panch Prayags (North → South Order)",
      title_hi: "पंच प्रयाग (उत्तर से दक्षिण क्रम)",
      trick_en: "V-N-K-R-D (Vishnu → Nanda → Karna → Rudra → Dev) · Tributaries: D-N-P-M-B (Dhauliganga, Nandakini, Pindar, Mandakini, Bhagirathi).",
      trick_hi: "वि-नं-क-रु-दे (विष्णु, नंद, कर्ण, रुद्र, देव) · सहायक नदियाँ: धौ-नं-पिं-मं-भा (धौलीगंगा, नंदाकिनी, पिंडर, मंदाकिनी, भागीरथी)।",
      source: "Uttarakhand Tourism / NMCG",
      verifiedDate: "2026-12-29",
      approved: true
    },
    {
      id: "mn-china-border",
      targetIds: ["uttarkashi", "chamoli", "pithoragarh"],
      title_en: "3 Districts Bordering Tibet (China)",
      title_hi: "तिब्बत (चीन) से सटे 3 जिले",
      trick_en: "U-C-P (West → East): Uttarkashi, Chamoli, Pithoragarh.",
      trick_hi: "उ-च-पि (पश्चिम से पूर्व): उत्तरकाशी, चमोली, पिथौरागढ़।",
      source: "Uttarakhand Administrative Map",
      verifiedDate: "2026-12-29",
      approved: true
    },
    {
      id: "mn-nepal-border",
      targetIds: ["pithoragarh", "champawat", "udham-singh-nagar"],
      title_en: "3 Districts Bordering Nepal",
      title_hi: "नेपाल से सटे 3 जिले",
      trick_en: "P-C-U (North → South along Kali River): Pithoragarh, Champawat, Udham Singh Nagar (Pithoragarh touches BOTH China & Nepal).",
      trick_hi: "पि-चं-उ (काली नदी के सहारे उत्तर से दक्षिण): पिथौरागढ़, चंपावत, उधम सिंह नगर (पिथौरागढ़ चीन और नेपाल दोनों से सटा है)।",
      source: "Uttarakhand Administrative Map",
      verifiedDate: "2026-12-29",
      approved: true
    },
    {
      id: "mn-six-parks",
      targetIds: ["jim-corbett", "nanda-devi-np", "valley-of-flowers", "rajaji-np", "gangotri-np", "govind-np"],
      title_en: "6 National Parks (Chronological Order)",
      title_hi: "6 राष्ट्रीय उद्यान (स्थापना वर्ष क्रम)",
      trick_en: "C-N-V-R-Ga-Go: Corbett (1936) → Nanda Devi (1982) → Valley of Flowers (1982) → Rajaji (1983) → Gangotri (1989) → Govind (1990).",
      trick_hi: "कॉ-नं-फू-रा-गं-गो: कॉर्बेट (1936) → नंदा देवी (1982) → फूलों की घाटी (1982) → राजाजी (1983) → गंगोत्री (1989) → गोविंद (1990)।",
      source: "Uttarakhand Forest Dept.",
      verifiedDate: "2026-12-29",
      approved: true
    },
    {
      id: "mn-five-tribes",
      targetIds: ["dehradun", "udham-singh-nagar", "pithoragarh"],
      title_en: "5 Scheduled Tribes of Uttarakhand",
      title_hi: "उत्तराखंड की 5 अनुसूचित जनजातियाँ",
      trick_en: "T-J-B-B-R (by population order): Tharu (largest), Jaunsari, Buksa (PVTG), Bhotia, Raji (PVTG, smallest).",
      trick_hi: "था-जौ-बु-भो-रा (जनसंख्या क्रम): थारू (सर्वाधिक), जौनसारी, बुक्सा (PVTG), भोटिया, राजी (PVTG, न्यूनतम)।",
      source: "Census 2011 / UK Tribal Welfare",
      verifiedDate: "2026-12-29",
      approved: true
    },
    {
      id: "mn-st-seats",
      targetIds: ["dehradun", "udham-singh-nagar", "almora"],
      title_en: "Reserved Seats (Lok Sabha & Vidhan Sabha)",
      title_hi: "आरक्षित सीटें (लोकसभा एवं विधानसभा)",
      trick_en: "Lok Sabha SC seat: Almora (only 1 of 5). Vidhan Sabha ST seats: C-N = Chakrata (Dehradun) & Nanakmatta (US Nagar) (2 of 70; 13 SC).",
      trick_hi: "लोकसभा SC सीट: अल्मोड़ा (5 में से 1)। विधानसभा ST सीटें: च-ना = चकराता (देहरादून) व नानकमत्ता (उधम सिंह नगर) (70 में से 2 ST, 13 SC)।",
      source: "Election Commission of India",
      verifiedDate: "2026-12-29",
      approved: true
    },
    {
      id: "mn-area-extremes",
      targetIds: ["chamoli", "uttarkashi", "champawat"],
      title_en: "Largest vs. Smallest Districts by Area",
      title_hi: "क्षेत्रफल में सबसे बड़े व छोटे जिले",
      trick_en: "Chamoli (8,030 km²) edges out Uttarkashi (8,016 km²) by just 14 km²; Champawat (1,765.78 km²) is the smallest.",
      trick_hi: "चमोली (8,030 वर्ग किमी) उत्तरकाशी (8,016 वर्ग किमी) से मात्र 14 वर्ग किमी बड़ा है; चंपावत (1,765.78 वर्ग किमी) सबसे छोटा है।",
      source: "Uttarakhand State Profile",
      verifiedDate: "2026-12-29",
      approved: true
    }
  ];

  global.UKPCS_MAP_DATA = {
    MNEMONICS: MNEMONICS,
    OWNER_EMAIL: "pwlayers@gmail.com",
    DISTRICT_ALIASES: DISTRICT_ALIASES,
    resolveDistrictId: resolveDistrictId,
    districtIdOfFeature: districtIdOfFeature,
    LOCATIONS: LOCATIONS,
    QUESTIONS: QUESTIONS,
    MATCH_PAIRS: MATCH_PAIRS,
    UK_GEOJSON_URLS: UK_GEOJSON_URLS,
    UK_FALLBACK_POLY: UK_FALLBACK_POLY,
    fetchUttarakhandGeoJSON: fetchUttarakhandGeoJSON,
    extractGeoRings: extractGeoRings,
    extractRingsFromGeoLayer: extractRingsFromGeoLayer,
    createUKMaskLayer: createUKMaskLayer
  };
})(window);
