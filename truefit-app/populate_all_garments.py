import os, sys, shutil, json

dl = r'C:\Users\DELLRYZEN3\Downloads'
dest_docs = r'C:\Users\DELLRYZEN3\Documents\truefit-app\static\garments'
dest_desk = r'C:\Users\DELLRYZEN3\Desktop\truefit-app\static\garments'
json_docs = r'C:\Users\DELLRYZEN3\Documents\truefit-app\data\garments.json'
json_desk = r'C:\Users\DELLRYZEN3\Desktop\truefit-app\data\garments.json'

os.makedirs(dest_docs, exist_ok=True)
os.makedirs(dest_desk, exist_ok=True)
os.makedirs(os.path.dirname(json_docs), exist_ok=True)
os.makedirs(os.path.dirname(json_desk), exist_ok=True)

dl_files = os.listdir(dl)

def find_file(partial):
    p_low = partial.lower()
    for f in dl_files:
        if p_low in f.lower():
            return f
    return None

def copy_garment(src_name, new_name):
    if not src_name:
        print('Missing src for:', new_name)
        return None
    src_path = os.path.join(dl, src_name)
    if not os.path.exists(src_path):
        print('File does not exist:', src_path)
        return None
    p1 = os.path.join(dest_docs, new_name)
    p2 = os.path.join(dest_desk, new_name)
    shutil.copy(src_path, p1)
    shutil.copy(src_path, p2)
    return '/static/garments/' + new_name

garments = []
curr_id = 1

# -------------------------------------------------------------
# 1. Girls Bottoms (IDs 1 to 12)
# -------------------------------------------------------------
girls_bottom_defs = [
    ('40 Stylish Wide Leg Pants', 'girls_bottom_white_wide_leg.jpg', 'Chic White Wide-Leg Palazzo Pants', 'white', 'chic'),
    ('Scarlet Darkness', 'girls_bottom_black_maxi_skirt.jpg', 'Ruffled Chiffon Flowy Maxi Skirt', 'black', 'vintage'),
    ('Black Wide-Leg Pants.jpg', 'girls_bottom_black_wide_leg.jpg', 'Tailored Black Wide-Leg Trousers', 'black', 'chic'),
    ('download (39).jpg', 'girls_bottom_black_flare_jeans.jpg', 'High-Waist Black Flared Bootcut Jeans', 'black', 'casual'),
    ('download (40).jpg', 'girls_bottom_light_blue_wide_jeans.jpg', 'Light Wash Wide-Leg Denim Jeans', 'light blue', 'casual'),
    ('download (41).jpg', 'girls_bottom_classic_blue_straight_jeans.jpg', 'Classic Mid-Blue Straight Leg Jeans', 'blue', 'casual'),
    ('download (42).jpg', 'girls_bottom_black_cargo_pants.jpg', 'Black Streetwear Multi-Pocket Cargo Pants', 'black', 'streetwear'),
    ('download (43).jpg', 'girls_bottom_khaki_cargo_pants.jpg', 'Khaki Beige Utility Cargo Trousers', 'khaki', 'casual'),
    ('download (44).jpg', 'girls_bottom_pink_wide_pleated_pants.jpg', 'Pastel Pink Wide-Leg Pleated Pants', 'pink', 'chic'),
    ('download (45).jpg', 'girls_bottom_brown_tiered_skirt.jpg', 'Boho Brown Tiered Ruffled Maxi Skirt', 'brown', 'vintage'),
    ('download (46).jpg', 'girls_bottom_butterfly_blue_jeans.jpg', 'Butterfly Embroidered Wide-Leg Jeans', 'blue', 'casual'),
    ('Ruffled Hem Skirt FallI', 'girls_bottom_purple_ruffled_skirt.jpg', 'Deep Purple Tiered Flowy Maxi Skirt', 'purple', 'chic')
]

girls_bottom_ids = {}
for partial, fname, name, color, style in girls_bottom_defs:
    src = find_file(partial)
    img_url = copy_garment(src, fname)
    if img_url:
        g = {
            'id': curr_id,
            'name': name,
            'image': img_url,
            'sizes': ['S', 'M', 'L', 'XL', 'XXL'],
            'section': 'girls',
            'category': 'Bottoms',
            'type': 'bottom',
            'color': color,
            'style': style
        }
        garments.append(g)
        girls_bottom_ids[fname] = curr_id
        curr_id += 1

# Quick references for girls matching bottoms:
WHITE_WIDE_LEG = girls_bottom_ids['girls_bottom_white_wide_leg.jpg']
BLACK_MAXI_SKIRT = girls_bottom_ids['girls_bottom_black_maxi_skirt.jpg']
BLACK_WIDE_LEG = girls_bottom_ids['girls_bottom_black_wide_leg.jpg']
BLACK_FLARE_JEANS = girls_bottom_ids['girls_bottom_black_flare_jeans.jpg']
LIGHT_BLUE_JEANS = girls_bottom_ids['girls_bottom_light_blue_wide_jeans.jpg']
BLUE_STRAIGHT_JEANS = girls_bottom_ids['girls_bottom_classic_blue_straight_jeans.jpg']
BLACK_CARGO = girls_bottom_ids['girls_bottom_black_cargo_pants.jpg']
KHAKI_CARGO = girls_bottom_ids['girls_bottom_khaki_cargo_pants.jpg']
PINK_PLEATED = girls_bottom_ids['girls_bottom_pink_wide_pleated_pants.jpg']
BROWN_TIERED_SKIRT = girls_bottom_ids['girls_bottom_brown_tiered_skirt.jpg']
PURPLE_MAXI_SKIRT = girls_bottom_ids['girls_bottom_purple_ruffled_skirt.jpg']

# -------------------------------------------------------------
# 2. Boys Bottoms (IDs 13 to 18)
# -------------------------------------------------------------
boys_bottom_defs = [
    ('Boys Cotton Cargo Pants', 'boys_bottom_beige_cargo.jpg', 'Relaxed Fit Beige Cotton Cargo Pants', 'beige', 'casual'),
    ('grey cargo pants _ Hollister', 'boys_bottom_grey_cargo.jpg', 'Charcoal Grey Hollister Cargo Pants', 'grey', 'streetwear'),
    ('cream jeans.jpg', 'boys_bottom_cream_jeans.jpg', 'Off-White Cream Straight Casual Jeans', 'cream', 'chic'),
    ('download (73).jpg', 'boys_bottom_light_blue_jeans.jpg', 'Light Wash Relaxed Straight Denim Jeans', 'light blue', 'casual'),
    ('Aesthetic Brown Wide-Leg', 'boys_bottom_brown_wide_leg.jpg', 'Retro Urban Brown Wide-Leg Pants', 'brown', 'retro'),
    ('download (74).jpg', 'boys_bottom_grey_wash_jeans.jpg', 'Vintage Charcoal Washed Denim Jeans', 'grey', 'streetwear')
]

boys_bottom_ids = {}
for partial, fname, name, color, style in boys_bottom_defs:
    src = find_file(partial)
    img_url = copy_garment(src, fname)
    if img_url:
        g = {
            'id': curr_id,
            'name': name,
            'image': img_url,
            'sizes': ['S', 'M', 'L', 'XL', 'XXL'],
            'section': 'boys',
            'category': 'Bottoms',
            'type': 'bottom',
            'color': color,
            'style': style
        }
        garments.append(g)
        boys_bottom_ids[fname] = curr_id
        curr_id += 1

# Quick references for boys matching bottoms:
BEIGE_CARGO = boys_bottom_ids['boys_bottom_beige_cargo.jpg']
GREY_CARGO = boys_bottom_ids['boys_bottom_grey_cargo.jpg']
CREAM_JEANS = boys_bottom_ids['boys_bottom_cream_jeans.jpg']
BOYS_LIGHT_JEANS = boys_bottom_ids['boys_bottom_light_blue_jeans.jpg']
BROWN_WIDE_LEG = boys_bottom_ids['boys_bottom_brown_wide_leg.jpg']
GREY_WASH_JEANS = boys_bottom_ids['boys_bottom_grey_wash_jeans.jpg']


# -------------------------------------------------------------
# 3. Girls Full Outfits: Sarees (type: full)
# -------------------------------------------------------------
girls_sarees = [
    ('Burnt Orange + Chocolate', 'girls_saree_burnt_orange.jpg', 'Burnt Orange & Chocolate Brown Silk Saree', 'orange'),
    ('download (28).jpg', 'girls_saree_black_red.jpg', 'Classic Black & Red Border Festive Saree', 'black'),
    ('download (31).jpg', 'girls_saree_cream_navy.jpg', 'Cream & Navy Blue Zari Border Saree', 'cream'),
    ('download (53).jpg', 'girls_saree_bw_stripes.jpg', 'Designer Black & White Striped Saree', 'black'),
    ('Womens Pastel Pink Soft Banarasi', 'girls_saree_pink_banarasi.jpg', 'Pastel Pink Soft Banarasi Silk Saree', 'pink'),
    ('Etsy to Pinterest', 'girls_saree_sage_green.jpg', 'Sage Green Elegant Woven Silk Saree', 'green'),
    ('Soft Silk Saree With Blouse Piece', 'girls_saree_peacock_blue.jpg', 'Peacock Blue Traditional Soft Silk Saree', 'blue'),
    ('Graceful Off-White Saree with Teal', 'girls_saree_offwhite_teal.jpg', 'Graceful Off-White Saree with Teal Zari', 'off-white'),
    ('Georgette saree', 'girls_saree_lime_georgette.jpg', 'Lime Green Designer Georgette Saree', 'lime'),
    ('Onam Kasavu Sarees 2026', 'girls_saree_kerala_kasavu.jpg', 'Kerala Traditional Golden Kasavu Saree', 'gold'),
    ('download (54).jpg', 'girls_saree_white_red_temple.jpg', 'Temple Border Pure White & Crimson Saree', 'white'),
    ('15 Onam Outfits', 'girls_saree_onam_gold.jpg', 'Kasavu Festival Ivory & Gold Zari Saree', 'ivory')
]

for partial, fname, name, color in girls_sarees:
    src = find_file(partial)
    img_url = copy_garment(src, fname)
    if img_url:
        garments.append({
            'id': curr_id,
            'name': name,
            'image': img_url,
            'sizes': ['S', 'M', 'L', 'XL', 'XXL'],
            'section': 'girls',
            'category': 'Saree',
            'type': 'full',
            'color': color,
            'style': 'ethnic'
        })
        curr_id += 1


# -------------------------------------------------------------
# 4. Girls Full Outfits: Chudithars & Ethnic Sets (type: full)
# -------------------------------------------------------------
girls_chudis = [
    ('butter yellow.jpg', 'girls_chudi_butter_yellow.jpg', 'Butter Yellow Embroidered Salwar Suit', 'yellow'),
    ('Butter Yellow Embroidered Kurti & Flared Palazzo', 'girls_coord_yellow_kurti_palazzo.jpg', 'Butter Yellow Kurti & Palazzo Co-ord Set', 'yellow'),
    ('download (32).jpg', 'girls_chudi_lavender_embroidered.jpg', 'Lavender Zari Embroidered Chudithar Set', 'lavender'),
    ('Pink Anarkali Suit Set with Organza', 'girls_anarkali_pink_organza.jpg', 'Pink Anarkali Suit with Organza Dupatta', 'pink'),
    ('Elegant Sky Blue Short Frock with Flared Sharara', 'girls_sharara_sky_blue.jpg', 'Sky Blue Frock & Flared Sharara Set', 'sky blue'),
    ('Indian Ethnic Sharara Set — Tiered Kurta', 'girls_sharara_tiered_gold.jpg', 'Tiered Ethnic Sharara Kurta Set with Gold Stripe', 'gold'),
    ('Dusty Rose Sequin Kurti', 'girls_kurti_dusty_rose.jpg', 'Dusty Rose Sequin Kurti & Palazzo Set', 'rose'),
    ('Black Bell Sleeve 3-Piece Set', 'girls_ethnic_black_bell_set.jpg', 'Black Bell Sleeve 3-Piece Festive Set', 'black')
]

for partial, fname, name, color in girls_chudis:
    src = find_file(partial)
    img_url = copy_garment(src, fname)
    if img_url:
        garments.append({
            'id': curr_id,
            'name': name,
            'image': img_url,
            'sizes': ['S', 'M', 'L', 'XL', 'XXL'],
            'section': 'girls',
            'category': 'Chudithar',
            'type': 'full',
            'color': color,
            'style': 'ethnic'
        })
        curr_id += 1


# -------------------------------------------------------------
# 5. Girls Full Outfits: Gowns, Frocks & Co-Ord Sets (type: full)
# -------------------------------------------------------------
girls_gowns = [
    ('ALIAO Vestido Longo A-Line', 'girls_gown_wine_red.jpg', 'Wine Red Satin A-Line Evening Gown', 'wine red'),
    ('Beautiful frock.jpg', 'girls_frock_brown_button.jpg', 'Classic Brown Buttoned Fit-and-Flare Frock', 'brown'),
    ('download (29).jpg', 'girls_half_saree_maroon_navy.jpg', 'Maroon & Navy Festive Traditional Half Saree', 'maroon'),
    ('Pink & White Ethnic Outfit _ Summer Desi', 'girls_top_skirt_pink_white.jpg', 'Pink Top & Flared White Skirt Ethnic Set', 'pink'),
    ('Queens closet.jpg', 'girls_dress_white_sailor.jpg', 'Vintage White Contrast Trim Sailor Dress', 'white'),
    ('ROMWE Vintage Hippie Floral Embroidered', 'girls_dress_navy_vintage_floral.jpg', 'Navy Blue Floral Embroidered Babydoll Dress', 'navy'),
    ('Savana ready 🎀🌸', 'girls_dress_yellow_wrap.jpg', 'Pastel Yellow Puff Sleeve Wrap Mini Dress', 'yellow'),
    ('Vestido midi de mezclilla', 'girls_dress_denim_midi.jpg', 'Retro Denim Button-Down Flare Midi Dress', 'denim blue'),
    ('Floral Fairytale', 'girls_dress_floral_fairytale.jpg', 'Ivory Floral Fairytale Tiered Gown', 'ivory'),
    ('Elegant floral dress', 'girls_dress_elegant_floral.jpg', 'Black Floral Long Sleeve A-Line Dress', 'black'),
    ('download (30).jpg', 'girls_combo_black_top_blue_jeans.jpg', 'Black Cap Sleeve Top & Wide Blue Jeans Set', 'black'),
    ('download (33).jpg', 'girls_combo_navy_vest_jeans.jpg', 'Navy Waistcoat & Baggy Denim Outfit Set', 'navy'),
    ('download (34).jpg', 'girls_combo_polo_blue_jeans.jpg', 'Black Collar Polo & Flared Denim Set', 'black'),
    ('download (35).jpg', 'girls_combo_pink_peplum_jeans.jpg', 'Pink Floral Peplum Top & Denim Jeans Set', 'pink'),
    ('download (36).jpg', 'girls_combo_plum_tunic_jeans.jpg', 'Plum Ruched Tunic & Straight Denim Set', 'plum'),
    ('Pink top & baggy jeans combo', 'girls_combo_pink_top_baggy_jeans.jpg', 'Pink Polo Top & Baggy Light Jeans Set', 'pink'),
    ('Trendy College Girl Look', 'girls_combo_trendy_college_girl.jpg', 'Black Floral Top & High-Rise Denim Set', 'black')
]

for partial, fname, name, color in girls_gowns:
    src = find_file(partial)
    img_url = copy_garment(src, fname)
    if img_url:
        garments.append({
            'id': curr_id,
            'name': name,
            'image': img_url,
            'sizes': ['S', 'M', 'L', 'XL', 'XXL'],
            'section': 'girls',
            'category': 'Top & Skirt',
            'type': 'full',
            'color': color,
            'style': 'casual'
        })
        curr_id += 1


# -------------------------------------------------------------
# 6. Girls Half-Dresses: Crop Tops & Western Tops (type: top)
# -------------------------------------------------------------
girls_tops = [
    ('A maroon top with a bow', 'girls_top_maroon_bow.jpg', 'Maroon Polo Crop Top with Ribbon Bow', 'maroon', WHITE_WIDE_LEG),
    ('asthetic western top for women', 'girls_top_western_brown.jpg', 'Aesthetic Chocolate Brown Peplum Top', 'brown', BROWN_TIERED_SKIRT),
    ('Casual Bell Sleeves Printed Women Maroon Top', 'girls_top_maroon_bell_sleeve.jpg', 'Maroon Floral Bell Sleeve Flared Top', 'maroon', WHITE_WIDE_LEG),
    ('cute summer top.jpg', 'girls_top_pink_floral_summer.jpg', 'Cute Pink Floral Ruffle Summer Top', 'pink', LIGHT_BLUE_JEANS),
    ('download (37).jpg', 'girls_top_yellow_bell_ribbed.jpg', 'Pastel Yellow Ribbed Bell Sleeve Top', 'yellow', LIGHT_BLUE_JEANS),
    ('download (38).jpg', 'girls_top_white_lace_mock.jpg', 'Ivory Lace Mock Neck Long Sleeve Top', 'white', BLACK_MAXI_SKIRT),
    ('download (47).jpg', 'girls_top_yellow_ruffle_crop.jpg', 'Butter Yellow Off-Shoulder Ruffle Crop Top', 'yellow', WHITE_WIDE_LEG),
    ('download (48).jpg', 'girls_top_brown_knit_cardigan.jpg', 'Mocha Brown Ribbed Knit Crop Cardigan', 'brown', BROWN_TIERED_SKIRT),
    ('lace top.jpg', 'girls_top_black_lace_square.jpg', 'Black Square Neck Lace Sleeve Corset Top', 'black', WHITE_WIDE_LEG),
    ('meesho under 200', 'girls_top_red_square_neck.jpg', 'Wine Red Square Neck Buttoned Long Sleeve Top', 'wine red', WHITE_WIDE_LEG),
    ('Women\'s Lace Trim Mock Neck Long Sleeve', 'girls_top_lavender_mock_neck.jpg', 'Lavender Ribbed Lace Trim Long Sleeve Top', 'lavender', WHITE_WIDE_LEG)
]

for partial, fname, name, color, match_bottom in girls_tops:
    src = find_file(partial)
    img_url = copy_garment(src, fname)
    if img_url:
        garments.append({
            'id': curr_id,
            'name': name,
            'image': img_url,
            'sizes': ['S', 'M', 'L', 'XL', 'XXL'],
            'section': 'girls',
            'category': 'Crop Top',
            'type': 'top',
            'color': color,
            'style': 'chic',
            'default_bottom_id': match_bottom
        })
        curr_id += 1


# -------------------------------------------------------------
# 7. Girls Half-Dresses: T-Shirts & Graphic Tees (type: top)
# -------------------------------------------------------------
girls_tees = [
    ('download (49).jpg', 'girls_tee_cream_summer_cat.jpg', 'Summer Cat Vintage Cream Graphic Tee', 'cream', LIGHT_BLUE_JEANS),
    ('download (50).jpg', 'girls_tee_lavender_floral.jpg', 'Lavender Daisy Floral Oversized Graphic Tee', 'lavender', WHITE_WIDE_LEG),
    ('download (51).jpg', 'girls_tee_dusty_pink_oversized.jpg', 'Dusty Rose New York Relaxed Fit Tee', 'pink', LIGHT_BLUE_JEANS),
    ('download (52).jpg', 'girls_tee_star_baseball.jpg', 'White & Black Star Raglan Baby Tee', 'black', BLACK_CARGO),
    ('hibiscus baby tee', 'girls_tee_hibiscus_brown.jpg', 'Chocolate Brown Hibiscus Tropical Baby Tee', 'brown', BROWN_TIERED_SKIRT),
    ('Graphic tee -20', 'girls_tee_pink_roses.jpg', 'Pink Botanical Roses Oversized Graphic Tee', 'pink', LIGHT_BLUE_JEANS)
]

for partial, fname, name, color, match_bottom in girls_tees:
    src = find_file(partial)
    img_url = copy_garment(src, fname)
    if img_url:
        garments.append({
            'id': curr_id,
            'name': name,
            'image': img_url,
            'sizes': ['S', 'M', 'L', 'XL', 'XXL'],
            'section': 'girls',
            'category': 'T-Shirt',
            'type': 'top',
            'color': color,
            'style': 'casual',
            'default_bottom_id': match_bottom
        })
        curr_id += 1


# -------------------------------------------------------------
# 8. Boys Half-Dresses: Shirts (type: top)
# -------------------------------------------------------------
boys_shirts = [
    ('JOGAL Boys Plaid Shirt Long Sleeve', 'boys_shirt_jogal_plaid.jpg', 'Tan & Brown Plaid Flannel Casual Shirt', 'brown', BEIGE_CARGO),
    ('download (55).jpg', 'boys_shirt_olive_green_linen.jpg', 'Olive Green Relaxed Linen Button-Down Shirt', 'olive green', CREAM_JEANS),
    ('Men smart casual shirt ⬇️⬇️ just under', 'boys_shirt_maroon_smart_casual.jpg', 'Deep Maroon Smart Casual Rolled Sleeve Shirt', 'maroon', CREAM_JEANS),
    ('old money look asthetic linen shirt', 'boys_shirt_yellow_linen.jpg', 'Pastel Yellow Old-Money Aesthetic Linen Shirt', 'yellow', CREAM_JEANS),
    ('Men’s Lavender Button Down Shirt', 'boys_shirt_lavender_button_down.jpg', 'Pastel Lavender Soft Oxford Button-Down Shirt', 'lavender', CREAM_JEANS),
    ('Boys formal Outfits.jpg', 'boys_shirt_mint_green_formal.jpg', 'Mint Green Tailored Smart Casual Shirt', 'mint green', CREAM_JEANS),
    ('download (56).jpg', 'boys_shirt_amber_brown.jpg', 'Warm Amber Brown Corduroy Long Sleeve Shirt', 'amber', CREAM_JEANS),
    ('Men’s Burgundy Casual Shirt', 'boys_shirt_burgundy_casual.jpg', 'Rich Burgundy Slim Fit Casual Shirt', 'burgundy', CREAM_JEANS),
    ('Black Checked Slim Fit Shirt', 'boys_shirt_black_checked.jpg', 'Classic Black Checked Slim Fit Cotton Shirt', 'black', GREY_WASH_JEANS),
    ('STRIP SHIRT.jpg', 'boys_shirt_beige_vertical_stripe.jpg', 'Beige & Navy Vertical Striped Resort Shirt', 'beige', BEIGE_CARGO),
    ('Men\'s Cotton Linen Shirt - White Shirt', 'boys_shirt_white_cotton_linen.jpg', 'Crisp White Cotton Linen Mandarin Collar Shirt', 'white', BROWN_WIDE_LEG),
    ('Mens pocket front Stripped Collar Shirt', 'boys_shirt_white_striped_pocket.jpg', 'White Striped Camp Collar Short Sleeve Shirt', 'white', BOYS_LIGHT_JEANS),
    ('download (57).jpg', 'boys_shirt_resort_floral_beige.jpg', 'Neutral Botanical Leaf Print Resort Shirt', 'beige', BEIGE_CARGO),
    ('download (58).jpg', 'boys_shirt_hawaiian_blue_floral.jpg', 'Cobalt Blue Floral Hawaiian Vacation Shirt', 'blue', CREAM_JEANS),
    ('download (59).jpg', 'boys_shirt_striped_green_black.jpg', 'Forest Green & Black Striped Resort Shirt', 'green', GREY_CARGO),
    ('download (60).jpg', 'boys_shirt_black_striped_layer.jpg', 'Black Striped Overshirt & White Tee Layer', 'black', GREY_WASH_JEANS)
]

for partial, fname, name, color, match_bottom in boys_shirts:
    src = find_file(partial)
    img_url = copy_garment(src, fname)
    if img_url:
        garments.append({
            'id': curr_id,
            'name': name,
            'image': img_url,
            'sizes': ['S', 'M', 'L', 'XL', 'XXL'],
            'section': 'boys',
            'category': 'Shirt & Pant',
            'type': 'top',
            'color': color,
            'style': 'formal',
            'default_bottom_id': match_bottom
        })
        curr_id += 1


# -------------------------------------------------------------
# 9. Boys Half-Dresses: T-Shirts, Polos & Hoodies (type: top)
# -------------------------------------------------------------
boys_tees = [
    ('₹329🥵 $3_2🤑 Visit site⭐', 'boys_tee_lime_green_streetwear.jpg', 'Lime Green Streetwear Graphic Oversized Tee', 'lime', GREY_CARGO),
    ('Purple Streetwear T-Shirt for Boys', 'boys_tee_purple_streetwear.jpg', 'Royal Purple Streetwear Crown Graphic T-Shirt', 'purple', GREY_WASH_JEANS),
    ('download (61).jpg', 'boys_sweatshirt_white_ny.jpg', 'Heather White NY Yankees Heavyweight Crewneck', 'white', GREY_WASH_JEANS),
    ('Premium Camel Brown Pullover Hoodie', 'boys_hoodie_camel_brown.jpg', 'Camel Brown Fleece Kangaroo Pocket Pullover Hoodie', 'camel', CREAM_JEANS),
    ('download (62).jpg', 'boys_sweater_cream_checked.jpg', 'Cream Checked Jacquard Knit Long Sleeve Sweater', 'cream', BROWN_WIDE_LEG),
    ('download (63).jpg', 'boys_jacket_offwhite_sherpa.jpg', 'Off-White Corduroy Sherpa Lined Trucker Jacket', 'off-white', BROWN_WIDE_LEG),
    ('Title_ SK Collection Premium Men\'s T-Shirt', 'boys_tee_colorblock_maroon_black.jpg', 'SK Collection Maroon, White & Black Colorblock Tee', 'colorblock', GREY_CARGO),
    ('download (64).jpg', 'boys_tee_tritone_tan_white.jpg', 'Tan, White & Black Minimalist Colorblock Tee', 'tan', BEIGE_CARGO),
    ('download (65).jpg', 'boys_tee_gradient_cyan_black.jpg', 'Cyan Blue to Black Ombre Gradient T-Shirt', 'cyan', GREY_WASH_JEANS),
    ('download (66).jpg', 'boys_tee_contrast_crimson_black.jpg', 'Crimson Red & Black Sport Stripe T-Shirt', 'crimson', GREY_CARGO),
    ('download (67).jpg', 'boys_tee_ringer_white_red.jpg', 'Vintage White & Crimson Contrast Collar Ringer Tee', 'white', BOYS_LIGHT_JEANS),
    ('Стильная голубая футболка поло', 'boys_polo_slate_blue.jpg', 'Slate Blue Classic Pique Knit Short Sleeve Polo', 'slate blue', CREAM_JEANS),
    ('Черная классическая футболка поло', 'boys_polo_black_classic.jpg', 'Jet Black Minimalist Short Sleeve Pique Polo', 'black', CREAM_JEANS),
    ('Mens Long-Sleeve Baseball Tees', 'boys_tee_baseball_raglan_black.jpg', 'Black & White Contrast Raglan Long Sleeve Tee', 'black', GREY_WASH_JEANS),
    ('Men’s & Women’s Jeans, Clothes & Accessories', 'boys_rugby_burgundy_navy.jpg', 'Burgundy & Navy Thick Stripe Long Sleeve Rugby Shirt', 'burgundy', CREAM_JEANS),
    ('Ralph Lauren Polo Ralph Lauren Stripe Rugby', 'boys_rugby_navy_white.jpg', 'Ralph Lauren Navy & White Striped Rugby Polo', 'navy', CREAM_JEANS),
    ('The _Vancos_ Retro Oversized Red & White', 'boys_tee_red_white_striped.jpg', 'Retro Red & White Horizontal Striped Long Sleeve Tee', 'red', BOYS_LIGHT_JEANS),
    ('download (68).jpg', 'boys_polo_yellow_white_striped.jpg', 'Yellow & White Bold Stripe Long Sleeve Rugby Polo', 'yellow', CREAM_JEANS),
    ('download (69).jpg', 'boys_polo_green_navy_striped.jpg', 'Forest Green & Navy Striped Classic Rugby Polo', 'forest green', BEIGE_CARGO),
    ('download (70).jpg', 'boys_sweatshirt_navy_crew.jpg', 'Deep Navy Collar Trim Relaxed Cotton Sweatshirt', 'navy', CREAM_JEANS),
    ('download (71).jpg', 'boys_sweatshirt_lilac_collar.jpg', 'Pastel Lilac Layered White Collar Sweatshirt', 'lilac', CREAM_JEANS),
    ('download (72).jpg', 'boys_sweatshirt_skyblue_collar.jpg', 'Sky Blue Layered White Collar Sweatshirt', 'sky blue', CREAM_JEANS)
]

for partial, fname, name, color, match_bottom in boys_tees:
    src = find_file(partial)
    img_url = copy_garment(src, fname)
    if img_url:
        garments.append({
            'id': curr_id,
            'name': name,
            'image': img_url,
            'sizes': ['S', 'M', 'L', 'XL', 'XXL'],
            'section': 'boys',
            'category': 'T-Shirt',
            'type': 'top',
            'color': color,
            'style': 'casual',
            'default_bottom_id': match_bottom
        })
        curr_id += 1

print(f'Successfully built catalogue with {len(garments)} garments.')
with open(json_docs, 'w', encoding='utf-8') as f:
    json.dump(garments, f, indent=2, ensure_ascii=False)
with open(json_desk, 'w', encoding='utf-8') as f:
    json.dump(garments, f, indent=2, ensure_ascii=False)
print('Saved garments.json to both workspaces successfully.')
