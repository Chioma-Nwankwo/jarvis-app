// Country codes only: the names come from the browser, in English.
const CODES = 'AF AX AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GF GA GM GE DE GH GI GR GD GP GT GG GN GW GY HT HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI XK KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG KP MK NO OM PK PW PS PA PG PY PE PH PL PT PR QA RE RO RU RW KN LC MF VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW'.split(' ');
const names = new Intl.DisplayNames(['en-GB'], { type: 'region' });
export const countryName = code => { try { return code ? names.of(code) : ''; } catch { return ''; } };
export const COUNTRIES = CODES.map(code => ({ code, name: countryName(code) })).sort((a, b) => a.name.localeCompare(b.name));
// The EEA (with the parts of France and Finland that are in the EU), Switzerland and the UK. Google allows only its paid Gemini
// service in apps offered to people there: https://aistudio.google.com/docs/terms
export const PAID_GEMINI_ONLY = new Set('AT BE BG HR CY CZ DK EE FI AX FR GF GP MQ RE YT MF DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH GB'.split(' '));
