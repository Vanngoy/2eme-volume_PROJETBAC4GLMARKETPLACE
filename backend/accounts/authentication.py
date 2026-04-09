"""
JWT : vérifie à chaque requête authentifiée que le compte n’est pas bloqué
(même si un access token était encore valide).
"""

from rest_framework.exceptions import PermissionDenied
from rest_framework_simplejwt.authentication import JWTAuthentication


class BlockingAwareJWTAuthentication(JWTAuthentication):
    def authenticate(self, request):
        out = super().authenticate(request)
        if out is None:
            return None
        user, token = out
        if hasattr(user, "profile") and user.profile.is_blocked:
            raise PermissionDenied(
                detail="Ce compte est bloqué. Contactez le support.",
                code="user_blocked",
            )
        return user, token
