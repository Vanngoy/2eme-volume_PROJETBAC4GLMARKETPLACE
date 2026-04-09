"""Calculs de commission (simulation, sans passerelle de paiement)."""

from __future__ import annotations

from decimal import Decimal

COMMISSION_RATE = Decimal("0.02")


def compute_commission(amount_total: Decimal) -> tuple[Decimal, Decimal]:
    """Retourne (commission, amount_prestataire). Commission = 2 % du total."""
    commission = (amount_total * COMMISSION_RATE).quantize(Decimal("0.01"))
    prestataire = (amount_total - commission).quantize(Decimal("0.01"))
    return commission, prestataire
