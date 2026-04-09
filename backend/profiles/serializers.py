from rest_framework import serializers

from profiles.models import PrestataireDocument, Profile
from roles.constants import PRESTATAIRE


class PrestataireDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrestataireDocument
        fields = ("id", "file", "uploaded_at")
        read_only_fields = ("id", "uploaded_at")


class ProfileSerializer(serializers.ModelSerializer):
    """Profil de l’utilisateur connecté (lecture + mise à jour partielle)."""

    email = serializers.EmailField(source="user.email", read_only=True)
    user_id = serializers.IntegerField(source="user.id", read_only=True)
    is_superuser = serializers.BooleanField(source="user.is_superuser", read_only=True)
    roles = serializers.SlugRelatedField(
        source="user.roles",
        many=True,
        read_only=True,
        slug_field="slug",
    )
    prestataire_pending = serializers.SerializerMethodField()
    company_documents = PrestataireDocumentSerializer(many=True, read_only=True)
    otp_required = serializers.SerializerMethodField()

    class Meta:
        model = Profile
        fields = (
            "user_id",
            "email",
            "is_superuser",
            "roles",
            "avatar",
            "phone",
            "location",
            "bio",
            "prestataire_type",
            "first_name",
            "last_name",
            "middle_name",
            "birth_date",
            "personal_address",
            "identity_document",
            "is_phone_verified",
            "company_name",
            "company_sector",
            "company_address",
            "company_email_verified",
            "company_documents",
            "is_blocked",
            "is_verified",
            "prestataire_pending",
            "otp_required",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "user_id",
            "email",
            "is_superuser",
            "roles",
            "is_blocked",
            "is_verified",
            "prestataire_pending",
            "otp_required",
            "created_at",
            "updated_at",
        )

    def get_prestataire_pending(self, obj: Profile) -> bool:
        has_p = obj.user.roles.filter(slug=PRESTATAIRE).exists()
        return has_p and not obj.is_verified

    def get_otp_required(self, obj: Profile) -> bool:
        has_p = obj.user.roles.filter(slug=PRESTATAIRE).exists()
        return has_p and obj.prestataire_type == "particulier" and not obj.is_phone_verified

    def validate(self, attrs):
        profile = self.instance
        user = profile.user
        has_prestataire = user.roles.filter(slug=PRESTATAIRE).exists()

        if not has_prestataire:
            return attrs

        next_type = attrs.get("prestataire_type", profile.prestataire_type)
        if next_type not in {"particulier", "entreprise"}:
            raise serializers.ValidationError(
                {"prestataire_type": "Choisissez 'particulier' ou 'entreprise'."}
            )

        if next_type == "particulier":
            phone = attrs.get("phone", profile.phone)
            required_fields = {
                "first_name": attrs.get("first_name", profile.first_name),
                "last_name": attrs.get("last_name", profile.last_name),
                "middle_name": attrs.get("middle_name", profile.middle_name),
                "birth_date": attrs.get("birth_date", profile.birth_date),
                "personal_address": attrs.get("personal_address", profile.personal_address),
            }
            missing = [key for key, value in required_fields.items() if not value]
            if not phone:
                missing.append("phone")
            if missing:
                raise serializers.ValidationError(
                    {
                        "detail": (
                            "Champs requis pour un prestataire particulier manquants : "
                            + ", ".join(sorted(missing))
                        )
                    }
                )

        if next_type == "entreprise":
            required_fields = {
                "company_name": attrs.get("company_name", profile.company_name),
                "company_sector": attrs.get("company_sector", profile.company_sector),
                "company_address": attrs.get("company_address", profile.company_address),
            }
            missing = [key for key, value in required_fields.items() if not value]
            if missing:
                raise serializers.ValidationError(
                    {
                        "detail": (
                            "Champs requis pour un prestataire entreprise manquants : "
                            + ", ".join(sorted(missing))
                        )
                    }
                )
        return attrs


class RequestPhoneOTPSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=32)

    def validate_phone(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Numéro de téléphone obligatoire.")
        return cleaned


class VerifyPhoneOTPSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=6, min_length=6)


class UploadPrestataireDocumentSerializer(serializers.Serializer):
    files = serializers.ListField(
        child=serializers.FileField(),
        min_length=1,
        write_only=True,
        help_text="Un ou plusieurs documents légaux.",
    )
