# -*- coding: utf-8 -*-

COMPANIES = [
    ('DHD', 'dhd.png'), ('Conexlog', 'ups_conexlog.png'), ('MSM Go', 'msm_go.png'), 
    ('Rex Livraison', 'rex.png'), ('RB Livraison', 'rblivraison.png'), 
    ('Speed Delivery', 'speeddelivery.png'), ('Areex', 'areex.png'), 
    ('Prest', 'prest.png'), ('Rocket Delivery', 'rocket.png'), 
    ('WorldExpress', 'worldexpress.png'), ('BA Consult', 'bacexpress.png'), 
    ('Packers', 'packers.png'), ('48Hr Livraison', '48hr.png'), 
    ('Mono Hub', 'mono.png'), ('Anderson Delivery', 'anderson.png'), 
    ('GOLIVRI', 'golivri.png'), ('Coyote Express', 'coyoteexpressdz.png'), 
    ('Salva Delivery', 'salvadelivery.png'), ('Distazero', 'distazero.png'), 
    ('FRET.Direct', 'fret.png'), ('TSL Express', 'tsl.png'), 
    ('Negmar Express', 'negmar.png'), ('Ultra Express', ''), 
    ('OM Express', 'omexpress.png'), ('Med Express', ''), 
    ('Allo Livraison', 'allolivraison.png'), ('Assil Delivery', 'adsil.png'), 
    ('Expedia Chrono', 'expediachrono.png'), ('HHD Express', 'hhexpress.png'), 
    ('Imir Logistics', 'imir.png'), ('Navex Delivery', 'navexdelivery.png'), 
    ('Swift Express', 'swift.png'), ('Univer Delivery', ''), 
    ('Colireli', 'colireli.png'), ('FZ Delivery', 'fzdelivery.png'), 
    ('Delivromail', ''), ('PDEX', '')
]

with open('dzmart_app/delivery/ecotrack.py', 'w', encoding='utf-8') as f:
    f.write('''# -*- coding: utf-8 -*-
"""
إضافة Ecotrack لشركات التوصيل (تدعم 37 شركة)
"""
import requests
from .base import BaseDeliveryProvider, register_provider

class BaseEcotrackProvider(BaseDeliveryProvider):
    is_ecotrack = True
    required_fields = [
        {"key": "url", "label": "رابط المنصة (Base URL)", "type": "text", "placeholder": "مثال: https://nom-societe.ecotrack.dz"},
        {"key": "token", "label": "API Token", "type": "password", "placeholder": "أدخل توكن API"},
    ]

    def _get_base_url(self):
        url = self.credentials.get("url", "").strip()
        if url.endswith("/"):
            url = url[:-1]
        return url

    def _headers(self):
        return {
            "Authorization": f"Bearer {self.credentials.get('token', '')}",
            "Accept": "application/json"
        }

    def get_shipping_cost(self, wilaya_id: int, delivery_type: str) -> float | None:
        return None

    def create_shipment(self, order_data: dict) -> dict:
        base_url = self._get_base_url()
        if not base_url:
            return {"success": False, "tracking": "", "error": "URL is missing"}

        delivery_type_code = "1" if order_data.get("delivery_type") == "desk" else "0"
        params = {
            "reference": str(order_data.get("external_id", "")),
            "nom_client": order_data.get("client_name", ""),
            "telephone": order_data.get("phone", ""),
            "adresse": order_data.get("address", ""),
            "commune": order_data.get("commune", ""),
            "code_wilaya": str(order_data.get("wilaya_id", "")),
            "montant": str(order_data.get("total", 0)),
            "remarque": order_data.get("note", ""),
            "produit": order_data.get("product_name", ""),
            "type": "1",
            "stop_desk": delivery_type_code
        }
        
        try:
            resp = requests.post(f"{base_url}/api/v1/create/order", params=params, headers=self._headers(), timeout=10)
            data = resp.json()
            if resp.status_code == 200 and data.get("tracking"):
                return {"success": True, "tracking": data.get("tracking", ""), "raw": data}
            else:
                return {"success": False, "tracking": "", "error": str(data)}
        except Exception as e:
            return {"success": False, "tracking": "", "error": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        return {"success": False, "status": "unknown", "error": "Endpoint not specified in documentation"}

    def get_label(self, tracking_id: str) -> dict:
        base_url = self._get_base_url()
        if not base_url:
            return {"success": False, "error": "URL is missing"}
        try:
            label_url = f"{base_url}/api/v1/get/order/label?tracking={tracking_id}"
            resp = requests.get(label_url, headers=self._headers(), timeout=10)
            if resp.status_code == 200:
                import base64
                pdf_base64 = base64.b64encode(resp.content).decode('utf-8')
                return {"success": True, "label_base64": pdf_base64, "content_type": "application/pdf"}
            else:
                return {"success": False, "error": f"Failed to download label. Status: {resp.status_code}"}
        except Exception as e:
            return {"success": False, "error": str(e)}
''')

    for name, icon in COMPANIES:
        slug = name.lower().replace(' ', '_').replace('.', '_')
        class_name = ''.join(word.capitalize() for word in slug.split('_')) + 'Provider'
        icon_str = f'"delivery/{icon}"' if icon else '""'
        f.write(f'''
@register_provider
class {class_name}(BaseEcotrackProvider):
    provider_id = "ecotrack_{slug}"
    name = "{name}"
    description = "توصيل عبر {name} (نظام Ecotrack)"
    logo = {icon_str}
''')

