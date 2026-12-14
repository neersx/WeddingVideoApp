import unittest

import server


class GoldenHourPhotoLimitTests(unittest.TestCase):
    def test_older_saved_settings_are_limited_to_one_to_three_photos(self):
        settings = server._normalized_template_settings({"_id": "golden-hour", "settings": {
            "minImages": 0, "maxImages": 4, "maxSlides": 4, "imagesPerDuration": {"30": 4, "10": 2}}})
        self.assertEqual((settings["minImages"], settings["maxImages"], settings["maxSlides"]), (1, 3, 3))
        self.assertEqual(settings["imagesPerDuration"], {"30": 3, "10": 2})

    def test_admin_can_allow_fewer(self):
        settings = server._normalized_template_settings({"_id": "golden-hour", "settings": {"maxImages": 2}})
        self.assertEqual((settings["minImages"], settings["maxImages"]), (1, 2))


if __name__ == "__main__":
    unittest.main()
