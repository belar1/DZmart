# -*- coding: utf-8 -*-
"""
WSGI config for ebaz project.
"""

import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ebaz.settings')

application = get_wsgi_application()