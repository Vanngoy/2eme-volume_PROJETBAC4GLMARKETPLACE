from django.contrib.auth import get_user_model
from rest_framework import serializers

from profiles.models import PrestataireDocument, Profile
from roles.constants import PRESTATAIRE

User = get_user_model()


class AdminUserListSerializer(serializers.ModelSerializer):
    roles = serializers.SlugRelatedField(
        many=True,
        read_only=True,
        slug_field="slug",
    )
    profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "email", "is_active", "is_staff", "date_joined", "roles", "profile")

    def get_profile(self, obj: User) -> dict:
        p = obj.profile
        request = self.context.get("request")

        def file_url(field_file):
            if not field_file:
                return None
            url = field_file.url
            return request.build_absolute_uri(url) if request else url

        company_docs = []
        docs_qs = getattr(p, "company_documents", PrestataireDocument.objects.none()).all()
        for d in docs_qs:
            company_docs.append(
                {
                    "id": d.id,
                    "file": file_url(d.file),
                    "uploaded_at": d.uploaded_at,
                }
            )

        return {
            "phone": p.phone,
            "location": p.location,
            "bio": p.bio,
            "is_blocked": p.is_blocked,
            "is_verified": p.is_verified,
            "avatar": file_url(p.avatar),
            "prestataire_type": p.prestataire_type,
            "first_name": p.first_name,
            "last_name": p.last_name,
            "middle_name": p.middle_name,
            "birth_date": p.birth_date,
            "personal_address": p.personal_address,
            "identity_document": file_url(p.identity_document),
            "company_name": p.company_name,
            "company_sector": p.company_sector,
            "company_address": p.company_address,
            "company_documents": company_docs,
        }


class BlockUserSerializer(serializers.Serializer):
    user_id = serializers.IntegerField(min_value=1)
    is_blocked = serializers.BooleanField()


class VerifyPrestataireSerializer(serializers.Serializer):
    user_id = serializers.IntegerField(min_value=1)

    def validate_user_id(self, value: int) -> int:
        try:
            user = User.objects.prefetch_related("roles").get(pk=value)
        except User.DoesNotExist as e:
            raise serializers.ValidationError("Utilisateur introuvable.") from e
        if not user.roles.filter(slug=PRESTATAIRE).exists():
            raise serializers.ValidationError(
                "Cet utilisateur n’a pas le rôle prestataire.",
            )
        return value
