"""The AI Story test set: 20 sample weddings across traditions, countries,
seasons, event counts and photo sets. Admin → AI videos → AI Story tests runs
them through the real pipeline (design, review, fix, render) so a person can
judge the results before AI Story goes live. This is the quality gate.

Each case is a DreamWedds-shaped payload, so it goes through the same
dreamwedds_story_facts as a real wedding. Photos are the bundled UK/US sample
photos (render-service/public/ai-story-samples), never real customers' and
never Indian couple images, whatever the wedding's tradition.
"""
from __future__ import annotations

import copy
from typing import Any, Dict, List, Optional, Tuple

from dreamwedds import dreamwedds_story_facts

SAMPLE_PHOTOS = {
    "couple": {"url": "static:ai-story-samples/couple-english-garden.webp", "focusX": 80, "focusY": 30},
    "bride": {"url": "static:ai-story-samples/bride-garden.webp"},
    "groom": {"url": "static:ai-story-samples/groom-suit.webp", "zoom": 1.25},
}
PHOTO_SETS = {"all": ("couple", "bride", "groom"), "couple": ("couple",), "none": ()}

# (title, ISO start, venue, city, is the main ceremony)
Event = Tuple[str, str, str, str, bool]


def _case(case_id: str, label: str, *, bride: Tuple[str, str], groom: Tuple[str, str], country: str, culture: str,
          tradition: str, events: List[Event], photos: str = "all", style: str = "", website: str = "") -> Dict[str, Any]:
    return {
        "id": case_id, "label": label, "photos": photos,
        "payload": {
            "wedding": {
                "id": f"test-{case_id}", "title": f"{bride[0]} & {groom[0]}", "country": country,
                "weddingDate": next(start for _, start, _, _, main in events if main)[:10] + "T00:00:00Z",
                "brideAndMaids": [{"firstName": bride[0], "lastName": bride[1], "isBride": True}],
                "groomAndMen": [{"firstName": groom[0], "lastName": groom[1], "isGroom": True}],
                "weddingEvents": [
                    {"title": title, "eventDate": start[:10] + "T00:00:00", "startTime": start, "isPrimary": main, "isActive": True,
                     "venue": {"name": venue, "city": city}}
                    for title, start, venue, city, main in events
                ],
            },
            "country": country, "weddingCulture": culture, "weddingTradition": tradition,
            "styleWish": style, "websiteUrl": website,
        },
    }


STORY_TEST_CASES: List[Dict[str, Any]] = [
    _case("uk-church-london", "UK · Christian · London, February · 2 events · all photos",
          bride=("Chloe", "Sarah"), groom=("Arvin", "David"), country="United Kingdom", culture="English", tradition="Christian",
          events=[("Wedding Ceremony", "2027-02-12T10:30:00", "Marriott Hotel", "London West", True),
                  ("Evening Dinner", "2027-02-12T19:30:00", "Marriott Hotel", "London West", False)],
          website="dreamwedds.com/chloe-and-arvin"),
    _case("uk-cotswolds-summer", "UK · civil ceremony · Cotswolds, June · 3 events · couple photo",
          bride=("Hannah", "Clarke"), groom=("Tom", "Whitaker"), country="United Kingdom", culture="English", tradition="Civil ceremony",
          events=[("Ceremony", "2027-06-19T13:00:00", "Barnsley House", "Cirencester", True),
                  ("Wedding Breakfast", "2027-06-19T15:30:00", "Barnsley House", "Cirencester", False),
                  ("Evening Reception", "2027-06-19T19:30:00", "The Orangery", "Cirencester", False)],
          photos="couple"),
    _case("scotland-ceilidh", "Scotland · Church of Scotland · Edinburgh, September · 2 events · all photos",
          bride=("Isla", "MacLeod"), groom=("Callum", "Fraser"), country="United Kingdom", culture="Scottish", tradition="Church of Scotland",
          events=[("Wedding Ceremony", "2027-09-11T14:00:00", "Canongate Kirk", "Edinburgh", True),
                  ("Ceilidh", "2027-09-11T19:00:00", "Prestonfield House", "Edinburgh", False)]),
    _case("ireland-catholic", "Ireland · Catholic · Galway, April · 2 events · couple photo",
          bride=("Aoife", "Byrne"), groom=("Ciaran", "Walsh"), country="Ireland", culture="Irish", tradition="Catholic",
          events=[("Nuptial Mass", "2027-04-24T12:00:00", "St Nicholas' Church", "Galway", True),
                  ("Reception", "2027-04-24T17:00:00", "Ashford Castle", "Cong", False)],
          photos="couple"),
    _case("us-nyc-jewish", "US · Jewish · New York, October · 2 events · all photos",
          bride=("Rachel", "Goldberg"), groom=("Daniel", "Katz"), country="United States", culture="Jewish", tradition="Jewish",
          events=[("Ceremony under the Chuppah", "2027-10-17T17:00:00", "The Plaza", "New York", True),
                  ("Reception", "2027-10-17T19:00:00", "The Plaza", "New York", False)],
          website="dreamwedds.com/rachel-and-daniel"),
    _case("us-texas-ranch", "US · Christian · Texas hill country, May · 3 events · couple photo",
          bride=("Emily", "Carter"), groom=("Jake", "Morrison"), country="United States", culture="American", tradition="Christian",
          events=[("Rehearsal Dinner", "2027-05-14T18:30:00", "Hotel Saint Cecilia", "Austin", False),
                  ("Wedding Ceremony", "2027-05-15T17:00:00", "Pecan Springs Ranch", "Dripping Springs", True),
                  ("Reception", "2027-05-15T18:30:00", "Pecan Springs Ranch", "Dripping Springs", False)],
          photos="couple", style="rustic but elegant"),
    _case("us-malibu-beach", "US · non-religious · Malibu beach, August · 1 event · no photos",
          bride=("Madison", "Reyes"), groom=("Ethan", "Brooks"), country="United States", culture="American", tradition="",
          events=[("Beach Ceremony & Dinner", "2027-08-21T17:30:00", "Malibu Rocky Oaks", "Malibu", True)],
          photos="none", style="relaxed, sunset colours"),
    _case("us-chicago-black-tie", "US · Catholic · Chicago, December · 2 events · all photos · black tie",
          bride=("Grace", "Kowalski"), groom=("Michael", "O'Brien"), country="United States", culture="American", tradition="Catholic",
          events=[("Wedding Mass", "2027-12-04T14:00:00", "Holy Name Cathedral", "Chicago", True),
                  ("Black-Tie Reception", "2027-12-04T18:30:00", "The Drake Hotel", "Chicago", False)],
          style="black tie, art deco"),
    _case("hindu-delhi-6", "India · Punjabi Hindu · Delhi, February · 6 events · all photos",
          bride=("Ananya", "Kapoor"), groom=("Arjun", "Malhotra"), country="India", culture="Hindu", tradition="Punjabi Hindu",
          events=[("Roka", "2027-02-17T12:00:00", "The Leela Palace", "New Delhi", False),
                  ("Haldi", "2027-02-18T10:00:00", "The Leela Palace", "New Delhi", False),
                  ("Mehendi", "2027-02-18T16:00:00", "The Leela Palace", "New Delhi", False),
                  ("Sangeet", "2027-02-19T19:30:00", "The Leela Palace", "New Delhi", False),
                  ("Wedding", "2027-02-20T19:00:00", "The Oberoi Farmhouse", "New Delhi", True),
                  ("Reception", "2027-02-21T20:00:00", "Taj Palace", "New Delhi", False)]),
    _case("tamil-chennai", "India · Tamil Hindu · Chennai, January · 2 events · no photos",
          bride=("Meenakshi", "Raghavan"), groom=("Karthik", "Subramanian"), country="India", culture="Hindu", tradition="Tamil Brahmin",
          events=[("Muhurtham", "2027-01-24T07:30:00", "Sri Krishna Gana Sabha", "Chennai", True),
                  ("Reception", "2027-01-24T19:00:00", "ITC Grand Chola", "Chennai", False)],
          photos="none"),
    _case("gujarati-ahmedabad", "India · Gujarati Hindu · Ahmedabad, November · 4 events · couple photo",
          bride=("Krupa", "Patel"), groom=("Nirav", "Shah"), country="India", culture="Hindu", tradition="Gujarati Hindu",
          events=[("Mandvo Mahurat", "2027-11-25T09:00:00", "The House of MG", "Ahmedabad", False),
                  ("Garba Night", "2027-11-25T20:00:00", "Karnavati Club", "Ahmedabad", False),
                  ("Wedding", "2027-11-26T11:00:00", "Karnavati Club", "Ahmedabad", True),
                  ("Reception", "2027-11-26T19:30:00", "Hyatt Regency", "Ahmedabad", False)],
          photos="couple"),
    _case("bengali-kolkata", "India · Bengali Hindu · Kolkata, March · 3 events · no photos",
          bride=("Ishita", "Banerjee"), groom=("Sourav", "Chatterjee"), country="India", culture="Hindu", tradition="Bengali Hindu",
          events=[("Aiburobhat", "2027-03-03T13:00:00", "Bride's family home", "Kolkata", False),
                  ("Biye", "2027-03-04T20:00:00", "Tollygunge Club", "Kolkata", True),
                  ("Bou Bhaat", "2027-03-06T19:30:00", "The Oberoi Grand", "Kolkata", False)],
          photos="none"),
    _case("sikh-birmingham", "UK · Sikh · Birmingham, July · 2 events · all photos",
          bride=("Simran", "Kaur Dhillon"), groom=("Harjeet", "Singh Sandhu"), country="United Kingdom", culture="Sikh", tradition="Sikh Anand Karaj",
          events=[("Anand Karaj", "2027-07-10T09:30:00", "Gurdwara Guru Nanak Nishkam Sewak Jatha", "Birmingham", True),
                  ("Reception", "2027-07-10T18:00:00", "The Botanical Gardens", "Birmingham", False)]),
    _case("nikah-lahore", "Pakistan · Muslim · Lahore, December · 3 events · couple photo",
          bride=("Ayesha", "Qureshi"), groom=("Hamza", "Siddiqui"), country="Pakistan", culture="Muslim", tradition="Muslim",
          events=[("Mehndi", "2027-12-09T20:00:00", "Royal Palm Golf & Country Club", "Lahore", False),
                  ("Nikah & Baraat", "2027-12-10T19:00:00", "Pearl Continental", "Lahore", True),
                  ("Walima", "2027-12-11T20:00:00", "Faletti's Hotel", "Lahore", False)],
          photos="couple"),
    _case("nikah-london", "UK · Muslim · London, May · 2 events · no photos",
          bride=("Sara", "Hussain"), groom=("Yusuf", "Rahman"), country="United Kingdom", culture="Muslim", tradition="Muslim",
          events=[("Nikah", "2027-05-29T14:00:00", "East London Mosque", "London", True),
                  ("Walima", "2027-05-30T18:00:00", "The Dorchester", "London", False)],
          photos="none"),
    _case("yoruba-lagos", "Nigeria · Yoruba · Lagos, April · 3 events · all photos",
          bride=("Adeola", "Adeyemi"), groom=("Tunde", "Bakare"), country="Nigeria", culture="Yoruba", tradition="Yoruba",
          events=[("Traditional Engagement", "2027-04-08T11:00:00", "Oriental Hotel", "Lagos", False),
                  ("White Wedding", "2027-04-10T11:00:00", "Cathedral Church of Christ", "Lagos", True),
                  ("Reception", "2027-04-10T15:00:00", "Eko Hotel", "Lagos", False)]),
    _case("igbo-enugu", "Nigeria · Igbo · Enugu, December · 3 events · no photos",
          bride=("Chiamaka", "Okafor"), groom=("Emeka", "Nwosu"), country="Nigeria", culture="Igbo", tradition="Igbo",
          events=[("Igba Nkwu", "2027-12-27T12:00:00", "Bride's family compound", "Enugu", False),
                  ("Church Wedding", "2027-12-29T10:00:00", "Holy Ghost Cathedral", "Enugu", True),
                  ("Reception", "2027-12-29T14:00:00", "Nike Lake Resort", "Enugu", False)],
          photos="none"),
    _case("chinese-singapore", "Singapore · Chinese · Singapore, October · 2 events · couple photo",
          bride=("Wei Ling", "Tan"), groom=("Jun Hao", "Lim"), country="Singapore", culture="Chinese", tradition="Chinese",
          events=[("Tea Ceremony", "2027-10-09T10:00:00", "Groom's family home", "Singapore", False),
                  ("Wedding Banquet", "2027-10-09T19:00:00", "Shangri-La Hotel", "Singapore", True)],
          photos="couple"),
    _case("greek-orthodox-athens", "Greece · Greek Orthodox · Athens, September · 2 events · all photos",
          bride=("Eleni", "Papadopoulos"), groom=("Nikos", "Georgiou"), country="Greece", culture="Greek", tradition="Greek Orthodox",
          events=[("Wedding Ceremony", "2027-09-18T18:00:00", "Agios Dionysios Areopagitis", "Athens", True),
                  ("Reception", "2027-09-18T21:00:00", "Ktima Kokotou", "Stamata", False)]),
    _case("tuscany-destination", "Italy · destination (UK couple) · Tuscany, June · 4 events · all photos",
          bride=("Sophie", "Turner"), groom=("James", "Harrington"), country="Italy", culture="English", tradition="Christian",
          events=[("Welcome Drinks", "2027-06-03T19:00:00", "Villa Cetinale", "Siena", False),
                  ("Wedding Ceremony", "2027-06-04T16:00:00", "Villa Cetinale", "Siena", True),
                  ("Wedding Dinner", "2027-06-04T19:30:00", "Villa Cetinale", "Siena", False),
                  ("Farewell Brunch", "2027-06-05T11:00:00", "Borgo Santo Pietro", "Chiusdino", False)],
          website="dreamwedds.com/sophie-and-james"),
]

CASES_BY_ID = {case["id"]: case for case in STORY_TEST_CASES}


def test_case_inputs(case: Dict[str, Any]) -> Dict[str, Any]:
    """The facts and context for a test case, through the real facts builder,
    with the bundled sample photos for its photo set."""
    built = dreamwedds_story_facts(copy.deepcopy(case["payload"]))
    built["facts"]["photos"] = {role: dict(SAMPLE_PHOTOS[role]) for role in PHOTO_SETS[case["photos"]]}
    return built


def case_summary(case: Dict[str, Any]) -> Dict[str, Any]:
    wedding = case["payload"]["wedding"]
    return {"id": case["id"], "label": case["label"], "photos": case["photos"], "events": len(wedding["weddingEvents"])}


def find_case(case_id: str) -> Optional[Dict[str, Any]]:
    return CASES_BY_ID.get(case_id)
