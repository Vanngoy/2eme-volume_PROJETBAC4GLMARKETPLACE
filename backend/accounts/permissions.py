from rest_framework.permissions import BasePermission

from roles.constants import ADMIN, PRESTATAIRE


class IsAdminRole(BasePermission):
    """Rôle « admin » en base ou superutilisateur Django."""

    message = "Accès réservé aux administrateurs."

    def has_permission(self, request, view):
        user = request.user
        if not user.is_authenticated:
            return False
        if user.is_superuser:
            return True
        return user.roles.filter(slug=ADMIN).exists()


class IsPrestataireVerified(BasePermission):
    """Utilisateur avec le rôle prestataire ET profil validé par un admin."""

    message = "Prestataire non vérifié : accès refusé."

    def has_permission(self, request, view):
        user = request.user
        if not user.is_authenticated:
            return False
        if not user.roles.filter(slug=PRESTATAIRE).exists():
            return False
        return bool(user.profile.is_verified)
