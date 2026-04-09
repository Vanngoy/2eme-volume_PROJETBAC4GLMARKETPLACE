import random
from datetime import timedelta

from django.utils import timezone
from rest_framework import status
from rest_framework.generics import RetrieveUpdateAPIView
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from profiles.models import PhoneOTP, PrestataireDocument, Profile
from profiles.serializers import (
    ProfileSerializer,
    RequestPhoneOTPSerializer,
    UploadPrestataireDocumentSerializer,
    VerifyPhoneOTPSerializer,
)
from roles.constants import PRESTATAIRE


class ProfileMeView(RetrieveUpdateAPIView):
    """
    GET / PUT / PATCH — profil de l’utilisateur authentifié.
    Champs sensibles (blocage, vérification) : lecture seule.
    """

    serializer_class = ProfileSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get_object(self) -> Profile:
        return (
            Profile.objects.select_related("user")
            .prefetch_related("user__roles")
            .get(user=self.request.user)
        )


class RequestPhoneOTPView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        profile = request.user.profile
        if not request.user.roles.filter(slug=PRESTATAIRE).exists():
            return Response(
                {"detail": "Action réservée aux prestataires."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if profile.prestataire_type != "particulier":
            return Response(
                {"detail": "OTP téléphone disponible uniquement pour un particulier."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ser = RequestPhoneOTPSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        profile.phone = ser.validated_data["phone"]
        profile.is_phone_verified = False
        profile.save(update_fields=["phone", "is_phone_verified", "updated_at"])

        code = f"{random.randint(0, 999999):06d}"
        expires_at = timezone.now() + timedelta(minutes=10)
        PhoneOTP.objects.update_or_create(
            profile=profile,
            defaults={
                "code": code,
                "expires_at": expires_at,
                "attempts": 0,
                "is_used": False,
            },
        )
        # Simulation OTP : exposé en réponse pour les environnements dev/test.
        return Response(
            {"detail": "Code OTP envoyé (simulation).", "otp_code": code, "expires_at": expires_at},
            status=status.HTTP_200_OK,
        )


class VerifyPhoneOTPView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        profile = request.user.profile
        if not request.user.roles.filter(slug=PRESTATAIRE).exists():
            return Response(
                {"detail": "Action réservée aux prestataires."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if profile.prestataire_type != "particulier":
            return Response(
                {"detail": "OTP téléphone disponible uniquement pour un particulier."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        ser = VerifyPhoneOTPSerializer(data=request.data)
        ser.is_valid(raise_exception=True)

        try:
            otp = profile.phone_otp
        except PhoneOTP.DoesNotExist:
            return Response(
                {"detail": "Aucun OTP actif. Demandez un nouveau code."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if otp.is_used or otp.is_expired():
            return Response(
                {"detail": "Le code OTP a expiré. Demandez un nouveau code."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        otp.attempts += 1
        if otp.code != ser.validated_data["code"]:
            otp.save(update_fields=["attempts", "updated_at"])
            return Response({"detail": "Code OTP invalide."}, status=status.HTTP_400_BAD_REQUEST)

        otp.is_used = True
        otp.save(update_fields=["attempts", "is_used", "updated_at"])
        profile.is_phone_verified = True
        profile.save(update_fields=["is_phone_verified", "updated_at"])
        return Response({"detail": "Téléphone vérifié avec succès."}, status=status.HTTP_200_OK)


class UploadPrestataireDocumentsView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, *args, **kwargs):
        profile = request.user.profile
        if not request.user.roles.filter(slug=PRESTATAIRE).exists():
            return Response(
                {"detail": "Action réservée aux prestataires."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if profile.prestataire_type != "entreprise":
            return Response(
                {"detail": "Documents multiples disponibles pour entreprise uniquement."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = UploadPrestataireDocumentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        for f in serializer.validated_data["files"]:
            PrestataireDocument.objects.create(profile=profile, file=f)
        return Response({"detail": "Documents uploadés."}, status=status.HTTP_201_CREATED)
