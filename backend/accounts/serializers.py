from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
    TokenRefreshSerializer,
)
from rest_framework_simplejwt.settings import api_settings as jwt_api_settings
from rest_framework_simplejwt.tokens import RefreshToken

from profiles.models import PrestataireDocument
from roles.constants import CLIENT, PRESTATAIRE
from roles.models import Role

User = get_user_model()

ALLOWED_SELF_REGISTER_SLUGS = frozenset({CLIENT, PRESTATAIRE})


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True, min_length=8)
    role_slugs = serializers.ListField(
        child=serializers.SlugField(),
        min_length=1,
        help_text="Un ou plusieurs rôles parmi : client, prestataire (pas admin).",
    )
    prestataire_type = serializers.ChoiceField(
        choices=("particulier", "entreprise"),
        required=False,
    )
    first_name = serializers.CharField(required=False, allow_blank=True)
    last_name = serializers.CharField(required=False, allow_blank=True)
    middle_name = serializers.CharField(required=False, allow_blank=True)
    birth_date = serializers.DateField(required=False)
    personal_address = serializers.CharField(required=False, allow_blank=True)
    phone = serializers.CharField(required=False, allow_blank=True)
    company_name = serializers.CharField(required=False, allow_blank=True)
    company_sector = serializers.CharField(required=False, allow_blank=True)
    company_address = serializers.CharField(required=False, allow_blank=True)
    identity_document = serializers.FileField(required=False, allow_null=True)
    rccm_document = serializers.FileField(required=False, allow_null=True)

    class Meta:
        model = User
        fields = (
            "email",
            "password",
            "password_confirm",
            "role_slugs",
            "prestataire_type",
            "first_name",
            "last_name",
            "middle_name",
            "birth_date",
            "personal_address",
            "phone",
            "company_name",
            "company_sector",
            "company_address",
            "identity_document",
            "rccm_document",
        )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Tolère role_slugs transmis en multipart sous forme de string JSON.
        data = getattr(self, "initial_data", None)
        if not data or "role_slugs" not in data:
            return
        raw = data.get("role_slugs")
        if not isinstance(raw, str):
            return
        raw = raw.strip()
        if not raw:
            return
        try:
            import json

            parsed = json.loads(raw) if raw.startswith("[") else [v.strip() for v in raw.split(",") if v.strip()]
        except Exception:
            return
        if isinstance(parsed, list):
            mutable = data.copy()
            if hasattr(mutable, "setlist"):
                mutable.setlist("role_slugs", parsed)
            else:
                mutable["role_slugs"] = parsed
            self.initial_data = mutable

    def validate_role_slugs(self, value):
        # Supporte JSON et multipart/form-data
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("[") and raw.endswith("]"):
                import json

                parsed = json.loads(raw)
                if not isinstance(parsed, list):
                    raise serializers.ValidationError("role_slugs invalide.")
                return parsed
            return [v.strip() for v in raw.split(",") if v.strip()]
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError(
                {"password_confirm": "Les mots de passe ne correspondent pas."}
            )
        slugs = set(attrs["role_slugs"])
        if not slugs:
            raise serializers.ValidationError(
                {"role_slugs": "Choisissez au moins un rôle : client ou prestataire."}
            )
        if not slugs.issubset(ALLOWED_SELF_REGISTER_SLUGS):
            raise serializers.ValidationError(
                {
                    "role_slugs": (
                        "Seuls les rôles « client » et « prestataire » sont autorisés "
                        "à l’inscription."
                    )
                }
            )
        if PRESTATAIRE in slugs:
            prestataire_type = attrs.get("prestataire_type")
            if prestataire_type not in {"particulier", "entreprise"}:
                raise serializers.ValidationError(
                    {"prestataire_type": "Le type prestataire est obligatoire."}
                )
            if prestataire_type == "particulier":
                required = (
                    "first_name",
                    "last_name",
                    "middle_name",
                    "birth_date",
                    "personal_address",
                    "phone",
                )
                missing = [key for key in required if not attrs.get(key)]
                if missing:
                    raise serializers.ValidationError(
                        {
                            "detail": "Champs requis manquants pour particulier : "
                            + ", ".join(missing)
                        }
                    )
                if not attrs.get("identity_document"):
                    raise serializers.ValidationError(
                        {"identity_document": "La pièce d'identité (photo) est obligatoire."}
                    )
            if prestataire_type == "entreprise":
                required = ("company_name", "company_sector", "company_address")
                missing = [key for key in required if not attrs.get(key)]
                if missing:
                    raise serializers.ValidationError(
                        {
                            "detail": "Champs requis manquants pour entreprise : "
                            + ", ".join(missing)
                        }
                    )
                if not attrs.get("rccm_document"):
                    raise serializers.ValidationError(
                        {"rccm_document": "La capture RCCM est obligatoire."}
                    )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        slugs = validated_data.pop("role_slugs")
        validated_data.pop("password_confirm")
        prestataire_type = validated_data.pop("prestataire_type", "")
        identity_document = validated_data.pop("identity_document", None)
        rccm_document = validated_data.pop("rccm_document", None)
        profile_fields = {
            "first_name": validated_data.pop("first_name", ""),
            "last_name": validated_data.pop("last_name", ""),
            "middle_name": validated_data.pop("middle_name", ""),
            "birth_date": validated_data.pop("birth_date", None),
            "personal_address": validated_data.pop("personal_address", ""),
            "phone": validated_data.pop("phone", ""),
            "company_name": validated_data.pop("company_name", ""),
            "company_sector": validated_data.pop("company_sector", ""),
            "company_address": validated_data.pop("company_address", ""),
        }
        password = validated_data.pop("password")
        user = User.objects.create_user(password=password, **validated_data)
        roles = []
        for slug in sorted(slugs):
            role, _ = Role.objects.get_or_create(
                slug=slug,
                defaults={"name": slug.replace("_", " ").title()},
            )
            roles.append(role)
        user.roles.set(roles)

        profile = user.profile
        has_prestataire = PRESTATAIRE in slugs
        if has_prestataire:
            profile.prestataire_type = prestataire_type
            for key, value in profile_fields.items():
                setattr(profile, key, value)
            if prestataire_type == "particulier" and identity_document:
                profile.identity_document = identity_document
            profile.is_verified = False
            profile.is_phone_verified = prestataire_type != "particulier"
        else:
            profile.is_verified = True
        profile.save()
        if has_prestataire and prestataire_type == "entreprise" and rccm_document:
            PrestataireDocument.objects.create(profile=profile, file=rccm_document)

        return user


def _user_payload(user: User) -> dict:
    profile = user.profile
    role_slugs = list(user.roles.values_list("slug", flat=True))
    prestataire_pending = PRESTATAIRE in role_slugs and not profile.is_verified
    return {
        "user": {
            "id": user.id,
            "email": user.email,
            "is_superuser": user.is_superuser,
            "roles": role_slugs,
            "profile": {
                "is_blocked": profile.is_blocked,
                "is_verified": profile.is_verified,
                "is_phone_verified": profile.is_phone_verified,
                "prestataire_type": profile.prestataire_type,
                "prestataire_pending": prestataire_pending,
            },
        }
    }


def issue_tokens_for_user(user: User) -> dict:
    refresh = RefreshToken.for_user(user)
    data = {"refresh": str(refresh), "access": str(refresh.access_token)}
    data.update(_user_payload(user))
    return data


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Login : refuse les comptes bloqués ; enrichit les claims JWT."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        role_slugs = list(user.roles.values_list("slug", flat=True))
        profile = user.profile
        token["email"] = user.email
        token["roles"] = role_slugs
        token["is_verified"] = profile.is_verified
        token["prestataire_pending"] = (
            PRESTATAIRE in role_slugs and not profile.is_verified
        )
        return token

    def validate(self, attrs):
        email = attrs.get("email")
        if email:
            try:
                u = User.objects.select_related("profile").get(
                    email__iexact=email.strip(),
                )
            except User.DoesNotExist:
                pass
            else:
                if u.profile.is_blocked:
                    raise AuthenticationFailed(
                        "Ce compte est bloqué. Contactez le support.",
                        code="user_blocked",
                    )
        data = super().validate(attrs)
        data["user"] = _user_payload(self.user)["user"]
        return data


class CustomTokenRefreshSerializer(TokenRefreshSerializer):
    """Refresh : invalide si le compte a été bloqué entre-temps."""

    def validate(self, attrs):
        refresh = self.token_class(attrs["refresh"])
        user_id = refresh.payload.get(jwt_api_settings.USER_ID_CLAIM)
        if user_id is not None:
            try:
                user = User.objects.select_related("profile").get(
                    **{jwt_api_settings.USER_ID_FIELD: user_id},
                )
            except User.DoesNotExist:
                pass
            else:
                if user.profile.is_blocked:
                    raise AuthenticationFailed(
                        "Ce compte est bloqué. Contactez le support.",
                        code="user_blocked",
                    )
        return super().validate(attrs)


class SocialLoginSerializer(serializers.Serializer):
    provider = serializers.ChoiceField(choices=("google", "facebook"))
    email = serializers.EmailField()
    social_id = serializers.CharField(max_length=255, required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    role_slug = serializers.ChoiceField(choices=(CLIENT, PRESTATAIRE), required=False)

    @transaction.atomic
    def create_or_login(self):
        data = self.validated_data
        role_slug = data.get("role_slug", CLIENT)
        role = Role.objects.filter(slug=role_slug).first()
        if role is None:
            raise serializers.ValidationError({"role_slug": "Rôle invalide."})

        user = User.objects.filter(email__iexact=data["email"].strip()).first()
        created = False
        if user is None:
            user = User.objects.create_user(
                email=data["email"].strip().lower(),
                password=User.objects.make_random_password(),
                first_name=data.get("first_name", ""),
                last_name=data.get("last_name", ""),
            )
            user.roles.add(role)
            profile = user.profile
            profile.is_verified = role.slug != PRESTATAIRE
            profile.save(update_fields=["is_verified", "updated_at"])
            created = True
        return user, created
