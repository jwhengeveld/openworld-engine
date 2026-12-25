"""Dubbele hoekpunten samenvoegen (gedeeld door de grond- en pandstap)."""
import numpy as np
def uniek(q,w):
    """dubbele punten samenvoegen, met behoud van volgorde (cachevriendelijk)"""
    u,inv=np.unique(np.ascontiguousarray(q).view(f'V{w}').ravel(),return_inverse=True); inv=inv.ravel(); first=np.full(len(u),len(inv)); np.minimum.at(first,inv,np.arange(len(inv))); od=np.argsort(first); rk=np.empty_like(od); rk[od]=np.arange(len(od)); return u[od].tobytes(),rk[inv].astype('<u4').tobytes(),len(u),len(inv)
