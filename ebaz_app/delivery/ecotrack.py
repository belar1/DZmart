# -*- coding: utf-8 -*-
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
        """
        تعريفة التوصيل من حساب البائع لدى Ecotrack.
        التوثيق: GET /api/v1/get/fees — لكل ولاية tarif (منزلي) وtarif_stopdesk (مكتب).
        «0» تعني أن الخدمة غير مقدمة في تلك الولاية → نرجع None.
        """
        base_url = self._get_base_url()
        if not base_url:
            return None
        try:
            resp = requests.get(f"{base_url}/api/v1/get/fees", headers=self._headers(), timeout=10)
            data = resp.json()
            for row in data.get("livraison") or []:
                if str(row.get("wilaya_id")) == str(wilaya_id):
                    val = row.get("tarif_stopdesk" if delivery_type == "desk" else "tarif")
                    return float(val) if val not in (None, "", "0") else None
        except Exception:
            return None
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
                tracking = data.get("tracking", "")
                # Lock the parcel at the carrier immediately — unvalidated
                # parcels sit as drafts and are never collected.
                validation = self.validate_shipment(tracking)
                warning = None
                if not validation.get("success"):
                    warning = "أُنشئت الشحنة لكن فشل تأكيدها لدى الشركة — أكّدها من لوحة الشركة"
                return {"success": True, "tracking": tracking, "raw": data,
                        "warning": warning}
            else:
                return {"success": False, "tracking": "", "error": str(data)}
        except Exception as e:
            return {"success": False, "tracking": "", "error": str(e)}

    def validate_shipment(self, tracking_id: str, ask_collection: bool = False) -> dict:
        """
        Confirm the parcel at the carrier so it enters the delivery pipeline.
        Unvalidated parcels sit as drafts and are never collected — this must
        run right after every successful create/order.
        """
        base_url = self._get_base_url()
        if not base_url:
            return {"success": False, "error": "URL is missing"}
        try:
            resp = requests.post(
                f"{base_url}/api/v1/valid/order",
                params={
                    "tracking": tracking_id,
                    "ask_collection": "1" if ask_collection else "0",
                },
                headers=self._headers(),
                timeout=10,
            )
            data = resp.json()
            if resp.status_code == 200 and data.get("success", True):
                return {"success": True}
            return {"success": False, "error": str(data)[:300]}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def verify_connection(self) -> dict:
        """
        Credential check — GET /api/v1/validate/token. Auth exception of this
        API: the token rides as a query param instead of the Bearer header.
        """
        base_url = self._get_base_url()
        if not base_url:
            return {"ok": False, "message": "رابط المنصة غير مضبوط"}
        try:
            resp = requests.get(
                f"{base_url}/api/v1/validate/token",
                params={"api_token": self.credentials.get("token", "")},
                headers=self._headers(),
                timeout=10,
            )
            if resp.status_code == 200:
                return {"ok": True, "message": "الاتصال ناجح — المفاتيح صحيحة"}
            return {"ok": False, "message": f"فشل التحقق (HTTP {resp.status_code})"}
        except Exception as e:
            return {"ok": False, "message": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        """
        جلب آخر حالة للطرد من Ecotrack وترجمتها إلى حالات Ebaz.
        التوثيق: GET /api/v1/get/tracking/info?tracking=
        الأنشطة: livred/encaissed/payed = تسليم — return_asked/return_in_transit/Return_received = إرجاع
        """
        base_url = self._get_base_url()
        if not base_url:
            return {"success": False, "status": "unknown", "error": "URL is missing"}
        try:
            resp = requests.get(
                f"{base_url}/api/v1/get/tracking/info",
                params={"tracking": tracking_id},
                headers=self._headers(),
                timeout=10,
            )
            data = resp.json()
            if resp.status_code != 200:
                return {"success": False, "status": "unknown", "error": str(data)}
            return {
                "success": True,
                "status": self.map_carrier_status(data),
                "carrier_activity": str(data.get("activity") or data.get("status") or ""),
                "raw": data,
            }
        except Exception as e:
            return {"success": False, "status": "unknown", "error": str(e)}

    @staticmethod
    def map_carrier_status(data: dict) -> str:
        """
        ترجمة حالة Ecotrack إلى حالات Ebaz.
        activity مفاتيح إنجليزية من التوثيق، وstatus نص فرنسي كاحتياط
        لأن بعض منصات Ecotrack تملأ واحداً منهما فقط.
        """
        activity = str(data.get("activity") or "").strip().lower()
        status_text = str(data.get("status") or "").strip().lower()
        if activity in ("livred", "encaissed", "payed"):
            return "delivered"
        if activity.startswith("return"):
            return "returned"
        # حالات ما بعد التسليم المالي تبدأ بكلمة Livre/Paiement — أما «En livraison» فتعني في الطريق
        if status_text.startswith(("livre", "livré", "paiement")):
            return "delivered"
        if "retour" in status_text:
            return "returned"
        # باقي الأنشطة تعني أن الطرد ما زال في الطريق
        return "shipped"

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

@register_provider
class DhdProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_dhd"
    name = "DHD Livraison"
    description = "توصيل عبر DHD Livraison(نظام Ecotrack)"
    logo = "delivery/dhd.png"

@register_provider
class ConexlogProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_conexlog"
    name = "Conexlog"
    description = "توصيل عبر Conexlog(نظام Ecotrack)"
    logo = "delivery/ups.png"

@register_provider
class MsmGoProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_msm_go"
    name = "MSM Go"
    description = "توصيل عبر MSM Go (نظام Ecotrack)"
    logo = "delivery/msm_go.png"

@register_provider
class RexLivraisonProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_rex_livraison"
    name = "Rex Livraison"
    description = "توصيل عبر Rex Livraison (نظام Ecotrack)"
    logo = "delivery/rex.png"

@register_provider
class RbLivraisonProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_rb_livraison"
    name = "RB Livraison"
    description = "توصيل عبر RB Livraison (نظام Ecotrack)"
    logo = "delivery/rblivraison.png"

@register_provider
class SpeedDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_speed_delivery"
    name = "Speed Delivery"
    description = "توصيل عبر Speed Delivery (نظام Ecotrack)"
    logo = "delivery/speeddelivery.png"

@register_provider
class AreexProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_areex"
    name = "Areex"
    description = "توصيل عبر Areex(نظام Ecotrack)"
    logo = "delivery/areex.png"

@register_provider
class PrestProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_prest"
    name = "Prest"
    description = "توصيل عبر Prest(نظام Ecotrack)"
    logo = "delivery/prest.png"

@register_provider
class RocketDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_rocket_delivery"
    name = "Rocket Delivery"
    description = "توصيل عبر Rocket Delivery (نظام Ecotrack)"
    logo = "delivery/rocket.png"

@register_provider
class WorldexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_worldexpress"
    name = "WorldExpress"
    description = "توصيل عبر WorldExpress(نظام Ecotrack)"
    logo = "delivery/world-express.png"

@register_provider
class BaConsultProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_ba_consult"
    name = "BA Consult"
    description = "توصيل عبر BA Consult (نظام Ecotrack)"
    logo = "delivery/bacexpress.png"

@register_provider
class PackersProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_packers"
    name = "Packers"
    description = "توصيل عبر Packers(نظام Ecotrack)"
    logo = "delivery/packers.png"

@register_provider
class Hr48LivraisonProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_48hr_livraison"
    name = "48Hr Livraison"
    description = "توصيل عبر 48Hr Livraison (نظام Ecotrack)"
    logo = "delivery/48hr.png"

@register_provider
class MonoHubProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_mono_hub"
    name = "Mono Hub"
    description = "توصيل عبر Mono Hub (نظام Ecotrack)"
    logo = "delivery/mono.png"

@register_provider
class AndersonDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_anderson_delivery"
    name = "Anderson Delivery"
    description = "توصيل عبر Anderson Delivery (نظام Ecotrack)"
    logo = "delivery/anderson.png"

@register_provider
class GolivriProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_golivri"
    name = "GOLIVRI"
    description = "توصيل عبر GOLIVRI(نظام Ecotrack)"
    logo = "delivery/golivri.png"

@register_provider
class CoyoteExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_coyote_express"
    name = "Coyote Express"
    description = "توصيل عبر Coyote Express (نظام Ecotrack)"
    logo = "delivery/coyoteexpressdz.png"

@register_provider
class SalvaDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_salva_delivery"
    name = "Salva Delivery"
    description = "توصيل عبر Salva Delivery (نظام Ecotrack)"
    logo = "delivery/salvadelivery.png"

@register_provider
class DistazeroProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_distazero"
    name = "Distazero"
    description = "توصيل عبر Distazero(نظام Ecotrack)"
    logo = "delivery/distazero.png"

@register_provider
class FretDirectProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_fret_direct"
    name = "FRET.Direct"
    description = "توصيل عبر FRET.Direct (نظام Ecotrack)"
    logo = "delivery/fret.png"

@register_provider
class TslExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_tsl_express"
    name = "TSL Express"
    description = "توصيل عبر TSL Express (نظام Ecotrack)"
    logo = "delivery/tsl.png"

@register_provider
class NegmarExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_negmar_express"
    name = "Negmar Express"
    description = "توصيل عبر Negmar Express (نظام Ecotrack)"
    logo = "delivery/negmar.png"

@register_provider
class UltraExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_ultra_express"
    name = "Ultra Express"
    description = "توصيل عبر Ultra Express (نظام Ecotrack)"
    logo = ""

@register_provider
class OmExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_om_express"
    name = "OM Express"
    description = "توصيل عبر OM Express (نظام Ecotrack)"
    logo = "delivery/omexpress.png"

@register_provider
class MedExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_med_express"
    name = "Med Express"
    description = "توصيل عبر Med Express (نظام Ecotrack)"
    logo = ""

@register_provider
class AlloLivraisonProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_allo_livraison"
    name = "Allo Livraison"
    description = "توصيل عبر Allo Livraison (نظام Ecotrack)"
    logo = "delivery/allolivraison.png"

@register_provider
class AssilDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_assil_delivery"
    name = "Assil Delivery"
    description = "توصيل عبر Assil Delivery (نظام Ecotrack)"
    logo = "delivery/adsil.png"

@register_provider
class ExpediaChronoProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_expedia_chrono"
    name = "Expedia Chrono"
    description = "توصيل عبر Expedia Chrono (نظام Ecotrack)"
    logo = "delivery/expediachrono.png"

@register_provider
class HhdExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_hhd_express"
    name = "HHD Express"
    description = "توصيل عبر HHD Express (نظام Ecotrack)"
    logo = "delivery/hhdexpress.png"

@register_provider
class ImirLogisticsProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_imir_logistics"
    name = "Imir Logistics"
    description = "توصيل عبر Imir Logistics (نظام Ecotrack)"
    logo = "delivery/imir.png"

@register_provider
class NavexDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_navex_delivery"
    name = "Navex Delivery"
    description = "توصيل عبر Navex Delivery (نظام Ecotrack)"
    logo = "delivery/navexdelivery.png"

@register_provider
class SwiftExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_swift_express"
    name = "Swift Express"
    description = "توصيل عبر Swift Express (نظام Ecotrack)"
    logo = "delivery/swift.png"

@register_provider
class UniverDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_univer_delivery"
    name = "Univer Delivery"
    description = "توصيل عبر Univer Delivery (نظام Ecotrack)"
    logo = ""

@register_provider
class ColireliProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_colireli"
    name = "Colireli"
    description = "توصيل عبر Colireli(نظام Ecotrack)"
    logo = "delivery/colireli.png"

@register_provider
class FzDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_fz_delivery"
    name = "FZ Delivery"
    description = "توصيل عبر FZ Delivery (نظام Ecotrack)"
    logo = "delivery/fzdelivery.png"

@register_provider
class DelivromailProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_delivromail"
    name = "Delivromail"
    description = "توصيل عبر Delivromail(نظام Ecotrack)"
    logo = ""

@register_provider
class PdexProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_pdex"
    name = "PDEX"
    description = "توصيل عبر PDEX(نظام Ecotrack)"
    logo = ""


@register_provider
class RsexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_rsexpress"
    name = "RS Express"
    description = "توصيل عبر RS Express(نظام Ecotrack)"
    logo = "delivery/rsexpress.png"

@register_provider
class RmexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_rmexpress"
    name = "RM Express"
    description = "توصيل عبر RM Express(نظام Ecotrack)"
    logo = ""

@register_provider
class Rj360ExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_rj360express"
    name = "RJ 360 Express"
    description = "توصيل عبر RJ 360 Express(نظام Ecotrack)"
    logo = "delivery/rj360express.png"

@register_provider
class AranexProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_aranex"
    name = "Aranex"
    description = "توصيل عبر Aranex(نظام Ecotrack)"
    logo = ""

@register_provider
class AtlasexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_atlasexpress"
    name = "Atlas Express"
    description = "توصيل عبر Atlas Express(نظام Ecotrack)"
    logo = "delivery/atlaexpress.png"

@register_provider
class AlaniaProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_alania"
    name = "Alania Express"
    description = "توصيل عبر Alania Express(نظام Ecotrack)"
    logo = "delivery/Alania.png"

@register_provider
class AmanaProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_amana"
    name = "Amana Speed"
    description = "توصيل عبر Amana Speed(نظام Ecotrack)"
    logo = "delivery/amana.png"

@register_provider
class OksboxProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_oksbox"
    name = "OKS Box"
    description = "توصيل عبر OKS Box(نظام Ecotrack)"
    logo = "delivery/oksbox.png"

@register_provider
class OvredProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_ovred"
    name = "Ovred"
    description = "توصيل عبر Ovred(نظام Ecotrack)"
    logo = "delivery/ovred.png"

@register_provider
class OntimeexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_ontimeexpress"
    name = "On Time Express"
    description = "توصيل عبر On Time Express(نظام Ecotrack)"
    logo = ""

@register_provider
class SiexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_siexpress"
    name = "SI Express"
    description = "توصيل عبر SI Express(نظام Ecotrack)"
    logo = ""

@register_provider
class SblProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_sbl"
    name = "SBL Express"
    description = "توصيل عبر SBL Express(نظام Ecotrack)"
    logo = ""

@register_provider
class ElguidedeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_elguidedelivery"
    name = "El Guide Delivery"
    description = "توصيل عبر El Guide Delivery(نظام Ecotrack)"
    logo = ""

@register_provider
class EcorapideexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_ecorapideexpress"
    name = "Eco Rapide Express"
    description = "توصيل عبر Eco Rapide Express(نظام Ecotrack)"
    logo = ""

@register_provider
class AbdeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_abdelivery"
    name = "AB Delivery"
    description = "توصيل عبر AB Delivery(نظام Ecotrack)"
    logo = "delivery/AB-delivery.png"

@register_provider
class FasthorseProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_fasthorse"
    name = "Fast Horse Express"
    description = "توصيل عبر Fast Horse Express(نظام Ecotrack)"
    logo = "delivery/fasthorse.png"

@register_provider
class BoogiProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_boogi"
    name = "Boogi Technologie"
    description = "توصيل عبر Boogi Technologie(نظام Ecotrack)"
    logo = ""

@register_provider
class BfkexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_bfkexpress"
    name = "BFK Express"
    description = "توصيل عبر BFK Express(نظام Ecotrack)"
    logo = ""

@register_provider
class ChampionlogisticsProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_championlogistics"
    name = "Champion Logistics"
    description = "توصيل عبر Champion Logistics(نظام Ecotrack)"
    logo = ""

@register_provider
class TawsilstarProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_tawsilstar"
    name = "Tawsil Star"
    description = "توصيل عبر Tawsil Star(نظام Ecotrack)"
    logo = "delivery/tawsil.png"

@register_provider
class JaguarProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_jaguar"
    name = "Jaguar Livraison"
    description = "توصيل عبر Jaguar Livraison(نظام Ecotrack)"
    logo = "delivery/jaguar.png"

@register_provider
class JoexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_joexpress"
    name = "Jo Express"
    description = "توصيل عبر Jo Express(نظام Ecotrack)"
    logo = ""

@register_provider
class GsecommerceProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_gsecommerce"
    name = "GS Ecommerce"
    description = "توصيل عبر GS Ecommerce(نظام Ecotrack)"
    logo = ""

@register_provider
class RihalexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_rihalexpress"
    name = "Rihal Express"
    description = "توصيل عبر Rihal Express(نظام Ecotrack)"
    logo = "delivery/rihalexpress.png"

@register_provider
class RutaexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_rutaexpress"
    name = "Ruta Express"
    description = "توصيل عبر Ruta Express(نظام Ecotrack)"
    logo = ""

@register_provider
class RoyaumedeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_royaumedelivery"
    name = "Royaume Delivery"
    description = "توصيل عبر Royaume Delivery(نظام Ecotrack)"
    logo = ""

@register_provider
class RedexProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_redex"
    name = "Red Ex"
    description = "توصيل عبر Red Ex(نظام Ecotrack)"
    logo = ""

@register_provider
class ZinyatecProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_zinyatec"
    name = "Zinya Tec"
    description = "توصيل عبر Zinya Tec(نظام Ecotrack)"
    logo = ""

@register_provider
class SamexProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_samex"
    name = "Samex"
    description = "توصيل عبر Samex(نظام Ecotrack)"
    logo = ""

@register_provider
class SpeedmailProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_speedmail"
    name = "Speed Mail"
    description = "توصيل عبر Speed Mail(نظام Ecotrack)"
    logo = "delivery/speedmail.png"

@register_provider
class SultancolisexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_sultancolisexpress"
    name = "Sultan Colis Express"
    description = "توصيل عبر Sultan Colis Express(نظام Ecotrack)"
    logo = ""

@register_provider
class CirtaexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_cirtaexpress"
    name = "Cirta Express"
    description = "توصيل عبر Cirta Express(نظام Ecotrack)"
    logo = ""

@register_provider
class VitransProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_vitrans"
    name = "Vitrans"
    description = "توصيل عبر Vitrans(نظام Ecotrack)"
    logo = ""

@register_provider
class ChronorexProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_chronorex"
    name = "Chronorex"
    description = "توصيل عبر Chronorex(نظام Ecotrack)"
    logo = ""

@register_provider
class ColexProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_colex"
    name = "Colex"
    description = "توصيل عبر Colex(نظام Ecotrack)"
    logo = "delivery/colexexpress.png"

@register_provider
class ColizoneProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_colizone"
    name = "Colizone"
    description = "توصيل عبر Colizone(نظام Ecotrack)"
    logo = ""

@register_provider
class QuickdeliverydzProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_quickdeliverydz"
    name = "Quick Delivery DZ"
    description = "توصيل عبر Quick Delivery DZ(نظام Ecotrack)"
    logo = ""

@register_provider
class LynxProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_lynx"
    name = "Lynx Express"
    description = "توصيل عبر Lynx Express(نظام Ecotrack)"
    logo = "delivery/lynx.png"

@register_provider
class LihlihexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_lihlihexpress"
    name = "LIH LIH Express"
    description = "توصيل عبر LIH LIH Express(نظام Ecotrack)"
    logo = "delivery/lihlihexpress.png"

@register_provider
class MajorexProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_majorex"
    name = "Majorex"
    description = "توصيل عبر Majorex(نظام Ecotrack)"
    logo = ""

@register_provider
class MazayaProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_mazaya"
    name = "Mazaya Logistics"
    description = "توصيل عبر Mazaya Logistics(نظام Ecotrack)"
    logo = "delivery/mazaya.png"

@register_provider
class OneexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_oneexpress"
    name = "One Express"
    description = "توصيل عبر One Express(نظام Ecotrack)"
    logo = ""

@register_provider
class WassimexpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_wassimexpress"
    name = "Wassim Express"
    description = "توصيل عبر Wassim Express(نظام Ecotrack)"
    logo = ""

@register_provider
class WeeweedeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_weeweedelivery"
    name = "Wee Wee Delivery"
    description = "توصيل عبر Wee Wee Delivery(نظام Ecotrack)"
    logo = "delivery/weewee.png"

@register_provider
class WindeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_windelivery"
    name = "Win Delivery"
    description = "توصيل عبر Win Delivery(نظام Ecotrack)"
    logo = "delivery/win_delivery.png"

# End of generated Ecotrack providers (2026 reference catalog)

# ==== شركات Ecotrack إضافية (كatalog 2026-10) ====

@register_provider
class ThreeMExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_3m_express"
    name = "3M Express"
    description = "توصيل عبر 3M Express (نظام Ecotrack)"
    logo = "delivery/3mexpress.png"


@register_provider
class FiveAProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_5a"
    name = "5A"
    description = "توصيل عبر 5A (نظام Ecotrack)"
    logo = "delivery/5a.png"


@register_provider
class YalitecProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_yalitec"
    name = "Yalitec"
    description = "توصيل عبر Yalitec (نظام Ecotrack)"
    logo = "delivery/Yalitec.png"


@register_provider
class AbexProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_abex"
    name = "ABEX DZ"
    description = "توصيل عبر ABEX DZ (نظام Ecotrack)"
    logo = "delivery/abex_dz.png"


@register_provider
class AlbahdjaProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_albahdja"
    name = "Albahdja"
    description = "توصيل عبر Albahdja (نظام Ecotrack)"
    logo = "delivery/albahdja.png"


@register_provider
class AlenaProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_alena"
    name = "Alena"
    description = "توصيل عبر Alena (نظام Ecotrack)"
    logo = "delivery/alena.png"


@register_provider
class AmExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_am_express"
    name = "AM Express"
    description = "توصيل عبر AM Express (نظام Ecotrack)"
    logo = "delivery/amexpress.png"


@register_provider
class AntilopeProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_antilope"
    name = "Antilope"
    description = "توصيل عبر Antilope (نظام Ecotrack)"
    logo = "delivery/antilope.png"


@register_provider
class BipDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_bip_delivery"
    name = "BIP Delivery"
    description = "توصيل عبر BIP Delivery (نظام Ecotrack)"
    logo = "delivery/bipdelivery.png"


@register_provider
class BringmeProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_bringme"
    name = "Bring Me"
    description = "توصيل عبر Bring Me (نظام Ecotrack)"
    logo = "delivery/bringme.png"


@register_provider
class CanastaProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_canasta"
    name = "Canasta"
    description = "توصيل عبر Canasta (نظام Ecotrack)"
    logo = "delivery/canasta.png"


@register_provider
class CasperDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_casper_delivery"
    name = "Casper Delivery"
    description = "توصيل عبر Casper Delivery (نظام Ecotrack)"
    logo = "delivery/casperdelivery.png"


@register_provider
class ColilogExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_colilog_express"
    name = "ColiLog Express"
    description = "توصيل عبر ColiLog Express (نظام Ecotrack)"
    logo = "delivery/colilogexpress.png"


@register_provider
class ColivraisonProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_colivraison"
    name = "Colivraison"
    description = "توصيل عبر Colivraison (نظام Ecotrack)"
    logo = "delivery/colivraison.png"


@register_provider
class CsExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_cs_express"
    name = "CS Express"
    description = "توصيل عبر CS Express (نظام Ecotrack)"
    logo = "delivery/csexpress.png"


@register_provider
class DchProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_dch"
    name = "DCH"
    description = "توصيل عبر DCH (نظام Ecotrack)"
    logo = "delivery/dch.png"


@register_provider
class DiplomaticoProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_diplomatico"
    name = "Diplomatico"
    description = "توصيل عبر Diplomatico (نظام Ecotrack)"
    logo = "delivery/diplomatico.png"


@register_provider
class DzchronoProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_dzchrono"
    name = "DZ Chrono"
    description = "توصيل عبر DZ Chrono (نظام Ecotrack)"
    logo = "delivery/dzchrono.png"


@register_provider
class ELogisticaProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_e_logistica"
    name = "E-Logistica"
    description = "توصيل عبر E-Logistica (نظام Ecotrack)"
    logo = "delivery/e-logistica.png"


@register_provider
class ElogistiaProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_elogistia"
    name = "Elogistia"
    description = "توصيل عبر Elogistia (نظام Ecotrack)"
    logo = "delivery/elogistia.png"


@register_provider
class EaglesProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_eagles"
    name = "Eagles"
    description = "توصيل عبر Eagles (نظام Ecotrack)"
    logo = "delivery/eagles.png"


@register_provider
class EasyAndSpeedProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_easy_and_speed"
    name = "Easy and Speed"
    description = "توصيل عبر Easy and Speed (نظام Ecotrack)"
    logo = "delivery/easyandspeed.png"


@register_provider
class EasyExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_easy_express"
    name = "Easy Express"
    description = "توصيل عبر Easy Express (نظام Ecotrack)"
    logo = "delivery/easyexpress.png"


@register_provider
class EcomDzProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_ecom_dz"
    name = "Ecom DZ"
    description = "توصيل عبر Ecom DZ (نظام Ecotrack)"
    logo = "delivery/ecom_dz.png"


@register_provider
class EcomExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_ecom_express"
    name = "Ecom Express"
    description = "توصيل عبر Ecom Express (نظام Ecotrack)"
    logo = "delivery/ecomexpress.png"


@register_provider
class EsendProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_esend"
    name = "eSend DZ"
    description = "توصيل عبر eSend DZ (نظام Ecotrack)"
    logo = "delivery/esend_dz.png"


@register_provider
class FastDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_fast_delivery"
    name = "Fast Delivery"
    description = "توصيل عبر Fast Delivery (نظام Ecotrack)"
    logo = "delivery/fast_delivery.png"


@register_provider
class FlashdzProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_flashdz"
    name = "Flash DZ"
    description = "توصيل عبر Flash DZ (نظام Ecotrack)"
    logo = "delivery/flashdz.png"


@register_provider
class GodymaProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_godyma"
    name = "Godyma"
    description = "توصيل عبر Godyma (نظام Ecotrack)"
    logo = "delivery/godyma.png"


@register_provider
class GuepexProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_guepex"
    name = "Guepex"
    description = "توصيل عبر Guepex (نظام Ecotrack)"
    logo = "delivery/guepex.png"


@register_provider
class HappinessProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_happiness"
    name = "Happiness"
    description = "توصيل عبر Happiness (نظام Ecotrack)"
    logo = "delivery/happiness.png"


@register_provider
class HonorTrackingProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_honor_tracking"
    name = "Honor Tracking"
    description = "توصيل عبر Honor Tracking (نظام Ecotrack)"
    logo = "delivery/honortracking.png"


@register_provider
class ItgvProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_itgv"
    name = "ITGV"
    description = "توصيل عبر ITGV (نظام Ecotrack)"
    logo = "delivery/itgv.png"


@register_provider
class KaziTourProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_kazi_tour"
    name = "Kazi Tour"
    description = "توصيل عبر Kazi Tour (نظام Ecotrack)"
    logo = "delivery/kazi_tour.png"


@register_provider
class KhoudhajtekProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_khoudhajtek"
    name = "Khoudhajtek"
    description = "توصيل عبر Khoudhajtek (نظام Ecotrack)"
    logo = "delivery/khoudhajtek.png"


@register_provider
class LeoparExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_leopar_express"
    name = "Leopar Express"
    description = "توصيل عبر Leopar Express (نظام Ecotrack)"
    logo = "delivery/leoparexpress.png"


@register_provider
class MagicExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_magic_express"
    name = "Magic Express"
    description = "توصيل عبر Magic Express (نظام Ecotrack)"
    logo = "delivery/magicexpress.png"


@register_provider
class MaystroDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_maystro_delivery"
    name = "Maystro Delivery"
    description = "توصيل عبر Maystro Delivery (نظام Ecotrack)"
    logo = "delivery/maystro_delivery.png"


@register_provider
class MehariProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_mehari"
    name = "Mehari"
    description = "توصيل عبر Mehari (نظام Ecotrack)"
    logo = "delivery/mehari.png"


@register_provider
class MoumenProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_moumen"
    name = "Moumen"
    description = "توصيل عبر Moumen (نظام Ecotrack)"
    logo = "delivery/moumen.png"


@register_provider
class MylerzProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_mylerz"
    name = "Mylerz"
    description = "توصيل عبر Mylerz (نظام Ecotrack)"
    logo = "delivery/mylerz.png"


@register_provider
class NearDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_near_delivery"
    name = "Near Delivery"
    description = "توصيل عبر Near Delivery (نظام Ecotrack)"
    logo = "delivery/near_delivery.png"


@register_provider
class PowerDeliveryProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_power_delivery"
    name = "Power Delivery"
    description = "توصيل عبر Power Delivery (نظام Ecotrack)"
    logo = "delivery/powerdelivery.png"


@register_provider
class RtlExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_rtl_express"
    name = "RTL Express"
    description = "توصيل عبر RTL Express (نظام Ecotrack)"
    logo = "delivery/rtlexpress.png"


@register_provider
class RushDeliveryDzProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_rush_delivery_dz"
    name = "Rush Delivery DZ"
    description = "توصيل عبر Rush Delivery DZ (نظام Ecotrack)"
    logo = "delivery/rushdeliverydz.png"


@register_provider
class S4LogisticProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_s4_logistic"
    name = "S4 Logistic"
    description = "توصيل عبر S4 Logistic (نظام Ecotrack)"
    logo = "delivery/s4logistic.png"


@register_provider
class SendboxProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_sendbox"
    name = "Sendbox"
    description = "توصيل عبر Sendbox (نظام Ecotrack)"
    logo = "delivery/sendbox.png"


@register_provider
class ServitecProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_servitec"
    name = "Servitec"
    description = "توصيل عبر Servitec (نظام Ecotrack)"
    logo = "delivery/servitec.png"


@register_provider
class SirafexProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_sirafex"
    name = "Sirafex"
    description = "توصيل عبر Sirafex (نظام Ecotrack)"
    logo = "delivery/sirafex.png"


@register_provider
class StalgerieProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_stalgerie"
    name = "Stalgerie"
    description = "توصيل عبر Stalgerie (نظام Ecotrack)"
    logo = "delivery/stalgerie.png"


@register_provider
class SwiftlyProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_swiftly"
    name = "Swiftly"
    description = "توصيل عبر Swiftly (نظام Ecotrack)"
    logo = "delivery/swiftly.png"


@register_provider
class TawseelProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_tawseel"
    name = "Tawseel"
    description = "توصيل عبر Tawseel (نظام Ecotrack)"
    logo = "delivery/tawseel.png"


@register_provider
class WeCanServicesProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_we_can_services"
    name = "We Can Services"
    description = "توصيل عبر We Can Services (نظام Ecotrack)"
    logo = "delivery/wecanservices.png"


@register_provider
class YounexExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_younex_express"
    name = "Younex Express"
    description = "توصيل عبر Younex Express (نظام Ecotrack)"
    logo = "delivery/younexexpress.png"


@register_provider
class ZimouExpressProvider(BaseEcotrackProvider):
    provider_id = "ecotrack_zimou_express"
    name = "Zimou Express"
    description = "توصيل عبر Zimou Express (نظام Ecotrack)"
    logo = "delivery/zimouexpress.png"

