/*
 * Cities suggested at checkout while the shopper types. Only a help: any other city can still be typed. Loaded when
 * the checkout opens, so it does not weigh on the other pages.
 */
const LISTS = {
  PK: "Abbottabad, Ahmadpur East, Arifwala, Attock, Badin, Bahawalnagar, Bahawalpur, Bannu, Batkhela, Bhakkar, Bhalwal, Burewala, Chakwal, Chaman, Charsadda, Chichawatni, Chiniot, Chishtian, Dadu, Daska, Dera Allah Yar, Dera Ghazi Khan, Dera Ismail Khan, Dera Murad Jamali, Dipalpur, Dir, Faisalabad, Fateh Jang, Ferozwala, Ghotki, Gilgit, Gojra, Gujar Khan, Gujranwala, Gujrat, Gwadar, Hafizabad, Hangu, Haripur, Haroonabad, Hasilpur, Hassan Abdal, Hub, Hyderabad, Islamabad, Jacobabad, Jalalpur Jattan, Jamshoro, Jaranwala, Jatoi, Jhang, Jhelum, Kabirwala, Kamalia, Kamoke, Kandhkot, Karachi, Karak, Kasur, Khairpur, Khanewal, Khanpur, Kharian, Khushab, Khuzdar, Kohat, Kot Addu, Kot Radha Kishan, Kotli, Kotri, Lahore, Lala Musa, Larkana, Layyah, Lodhran, Loralai, Mailsi, Malakand, Mandi Bahauddin, Mansehra, Mardan, Matiari, Mian Channu, Mianwali, Mingora, Mirpur, Mirpur Khas, Moro, Multan, Muridke, Murree, Muzaffarabad, Muzaffargarh, Nankana Sahib, Narowal, Nawabshah, Nowshera, Okara, Pakpattan, Parachinar, Pasrur, Pattoki, Peshawar, Phalia, Pindi Bhattian, Pir Mahal, Quetta, Rahim Yar Khan, Raiwind, Rajanpur, Ratodero, Rawalakot, Rawalpindi, Renala Khurd, Risalpur, Rohri, Sadiqabad, Sahiwal, Sanghar, Sangla Hill, Sargodha, Shahdadkot, Shahdadpur, Shahkot, Shakargarh, Sheikhupura, Shikarpur, Shorkot, Shujabad, Sialkot, Sibi, Skardu, Sukkur, Swabi, Swat, Talagang, Tando Adam, Tando Allahyar, Tando Muhammad Khan, Tank, Taunsa, Taxila, Thatta, Timergara, Toba Tek Singh, Turbat, Umerkot, Vehari, Wah Cantt, Wazirabad, Zhob",
  AE: "Abu Dhabi, Ajman, Al Ain, Al Dhafra, Dibba, Dubai, Fujairah, Hatta, Jebel Ali, Khor Fakkan, Madinat Zayed, Ras Al Khaimah, Ruwais, Sharjah, Umm Al Quwain",
  SA: "Abha, Al Ahsa, Al Bahah, Al Jubail, Al Khafji, Al Kharj, Al Khobar, Al Majmaah, Al Qatif, Al Qunfudhah, Arar, Bisha, Buraidah, Dammam, Dhahran, Hafar Al Batin, Hail, Hofuf, Jazan, Jeddah, Khamis Mushait, Madinah, Makkah, Najran, Rabigh, Ras Tanura, Riyadh, Sakaka, Tabuk, Taif, Unaizah, Yanbu",
  QA: "Al Khor, Al Rayyan, Al Shamal, Al Wakrah, Doha, Dukhan, Lusail, Mesaieed, Umm Salal",
  KW: "Al Ahmadi, Al Farwaniyah, Al Jahra, Fahaheel, Hawalli, Kuwait City, Mangaf, Mubarak Al Kabeer, Sabah Al Salem, Salmiya",
  OM: "Al Buraimi, Barka, Duqm, Ibra, Ibri, Khasab, Muscat, Nizwa, Rustaq, Salalah, Seeb, Sohar, Sur",
  BH: "Al Hidd, Budaiya, Hamad Town, Isa Town, Manama, Muharraq, Riffa, Sitra",
  IN: "Agra, Ahmedabad, Ajmer, Aligarh, Allahabad, Amritsar, Asansol, Aurangabad, Bareilly, Belgaum, Bengaluru, Bhopal, Bhubaneswar, Chandigarh, Chennai, Coimbatore, Cuttack, Dehradun, Delhi, Dhanbad, Durgapur, Faridabad, Ghaziabad, Gorakhpur, Guntur, Gurugram, Guwahati, Gwalior, Hubli, Hyderabad, Indore, Jabalpur, Jaipur, Jalandhar, Jammu, Jamnagar, Jamshedpur, Jodhpur, Kanpur, Kochi, Kolhapur, Kolkata, Kota, Kozhikode, Lucknow, Ludhiana, Madurai, Mangaluru, Meerut, Moradabad, Mumbai, Mysuru, Nagpur, Nashik, Navi Mumbai, Nellore, Noida, Patna, Pune, Raipur, Rajkot, Ranchi, Salem, Siliguri, Solapur, Srinagar, Surat, Thane, Thiruvananthapuram, Tiruchirappalli, Tirupati, Udaipur, Ujjain, Vadodara, Varanasi, Vijayawada, Visakhapatnam, Warangal",
  BD: "Barishal, Bogura, Brahmanbaria, Chattogram, Comilla, Cox's Bazar, Dhaka, Dinajpur, Faridpur, Feni, Gazipur, Jamalpur, Jashore, Khulna, Kushtia, Mymensingh, Narayanganj, Narsingdi, Noakhali, Pabna, Rajshahi, Rangpur, Savar, Sirajganj, Sylhet, Tangail, Tongi",
  LK: "Anuradhapura, Badulla, Batticaloa, Colombo, Dehiwala, Galle, Gampaha, Jaffna, Kalmunai, Kandy, Kurunegala, Matara, Moratuwa, Negombo, Ratnapura, Trincomalee, Vavuniya",
  GB: "Aberdeen, Bath, Belfast, Birmingham, Blackburn, Blackpool, Bolton, Bournemouth, Bradford, Brighton, Bristol, Cambridge, Cardiff, Coventry, Derby, Dundee, Edinburgh, Exeter, Glasgow, Gloucester, Huddersfield, Hull, Inverness, Ipswich, Leeds, Leicester, Liverpool, London, Luton, Manchester, Middlesbrough, Milton Keynes, Newcastle upon Tyne, Newport, Northampton, Norwich, Nottingham, Oldham, Oxford, Peterborough, Plymouth, Portsmouth, Preston, Reading, Rochdale, Sheffield, Slough, Southampton, Stockport, Stoke-on-Trent, Sunderland, Swansea, Swindon, Wakefield, Walsall, Warrington, Watford, Wolverhampton, York",
  US: "Albuquerque, Anaheim, Arlington, Atlanta, Austin, Bakersfield, Baltimore, Boston, Brooklyn, Buffalo, Charlotte, Chicago, Cincinnati, Cleveland, Colorado Springs, Columbus, Dallas, Denver, Detroit, El Paso, Fort Worth, Fresno, Honolulu, Houston, Indianapolis, Irvine, Jacksonville, Jersey City, Kansas City, Las Vegas, Long Beach, Los Angeles, Louisville, Memphis, Mesa, Miami, Milwaukee, Minneapolis, Nashville, New Orleans, New York, Newark, Oakland, Oklahoma City, Omaha, Orlando, Philadelphia, Phoenix, Pittsburgh, Portland, Queens, Raleigh, Richmond, Sacramento, Saint Louis, Salt Lake City, San Antonio, San Diego, San Francisco, San Jose, Seattle, Tampa, Tucson, Tulsa, Virginia Beach, Washington",
  CA: "Barrie, Brampton, Burnaby, Calgary, Edmonton, Gatineau, Halifax, Hamilton, Kelowna, Kingston, Kitchener, Laval, London, Longueuil, Markham, Mississauga, Montreal, Oshawa, Ottawa, Quebec City, Regina, Richmond, Richmond Hill, Saskatoon, Scarborough, Surrey, Toronto, Vancouver, Vaughan, Victoria, Windsor, Winnipeg",
  AU: "Adelaide, Albury, Ballarat, Bendigo, Brisbane, Cairns, Canberra, Darwin, Geelong, Gold Coast, Hobart, Launceston, Melbourne, Newcastle, Perth, Sunshine Coast, Sydney, Toowoomba, Townsville, Wollongong",
};

/**
 * Cities to suggest for a country. `areas` are the store's shipping zones ({ countries, cities }): their cities come
 * along, and when the store only delivers to named cities, those are the only ones.
 */
export function cityOptions(country, areas = []) {
  const here = areas.filter((a) => !a.countries?.length || a.countries.includes(country));
  const named = here.flatMap((a) => a.cities || []);
  const onlyNamed = here.length > 0 && here.every((a) => a.cities?.length);
  const all = [...(onlyNamed ? [] : (LISTS[country] || "").split(", ")), ...named].map((c) => String(c).trim()).filter(Boolean);
  return [...new Map(all.map((c) => [c.toLowerCase(), c])).values()].sort((a, b) => a.localeCompare(b));
}
