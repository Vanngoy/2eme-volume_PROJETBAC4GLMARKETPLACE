from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from accounts.serializers import (
    CustomTokenObtainPairSerializer,
    RegisterSerializer,
    SocialLoginSerializer,
    issue_tokens_for_user,
)


class RegisterView(APIView):
    """Inscription avec choix de rôle(s) : client et/ou prestataire."""

    permission_classes = [AllowAny]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def post(self, request, *args, **kwargs):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        data = issue_tokens_for_user(user)
        return Response(data, status=status.HTTP_201_CREATED)


class LoginView(TokenObtainPairView):
    """Connexion : JWT access + refresh ; comptes bloqués refusés."""

    permission_classes = [AllowAny]
    serializer_class = CustomTokenObtainPairSerializer


class SocialLoginView(APIView):
    """
    Connexion sociale (Google/Facebook).
    Version actuelle: flux simplifié côté backend (provider + email) pour API JWT.
    """

    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        serializer = SocialLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, created = serializer.create_or_login()
        payload = issue_tokens_for_user(user)
        payload["created"] = created
        return Response(payload, status=status.HTTP_200_OK)
