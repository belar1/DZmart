# -*- coding: utf-8 -*-
"""
إعادة تسمية مخطط قاعدة البيانات القديم ebaz_app إلى dzmart_app.

يعمل قبل migrate في الإنتاج (Dockerfile / nixpacks) وعلى قواعد البيانات
القائمة منذ النسخة القديمة. آمن للتشغيل المتكرر وعلى قاعدة بيانات جديدة.
"""

from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction

LEGACY_APP = "ebaz_app"
NEW_APP = "dzmart_app"
LEGACY_PREFIX = f"{LEGACY_APP}_"
NEW_PREFIX = f"{NEW_APP}_"
LEGACY_INDEX = f"{LEGACY_APP}_ca_provide_9fc31c_idx"
NEW_INDEX = f"{NEW_APP}__provide_55426a_idx"


class Command(BaseCommand):
    help = "Rename legacy ebaz_app tables, index and Django rows to dzmart_app (idempotent)."
    requires_system_checks = []
    requires_migrations_checks = False

    def handle(self, *args, **options):
        with transaction.atomic(), connection.cursor() as cursor:
            tables = set(connection.introspection.table_names(cursor))
            if "django_migrations" not in tables:
                self.stdout.write(
                    "Fresh database (no django_migrations) — skipping legacy rename."
                )
                return

            legacy_tables = sorted(
                t for t in tables if t.startswith(LEGACY_PREFIX)
            )
            quote = connection.ops.quote_name
            conflicts = [
                t
                for t in legacy_tables
                if (NEW_PREFIX + t[len(LEGACY_PREFIX):]) in tables
            ]
            if conflicts:
                raise CommandError(
                    "Cannot rename legacy tables because dzmart_app tables "
                    "already exist: " + ", ".join(conflicts)
                )

            for old_table in legacy_tables:
                new_table = NEW_PREFIX + old_table[len(LEGACY_PREFIX):]
                cursor.execute(
                    f"ALTER TABLE {quote(old_table)} RENAME TO {quote(new_table)}"
                )
                self.stdout.write(f"  table: {old_table} -> {new_table}")

            renamed_index = 0
            if connection.vendor == "postgresql":
                cursor.execute(
                    "SELECT relname FROM pg_class WHERE relkind = 'i' AND relname IN (%s, %s)",
                    [LEGACY_INDEX, NEW_INDEX],
                )
                existing_indexes = {row[0] for row in cursor.fetchall()}
                if LEGACY_INDEX in existing_indexes and NEW_INDEX in existing_indexes:
                    raise CommandError(
                        f"Cannot rename index {LEGACY_INDEX}: "
                        f"{NEW_INDEX} already exists."
                    )
                if LEGACY_INDEX in existing_indexes:
                    cursor.execute(
                        f"ALTER INDEX {quote(LEGACY_INDEX)} RENAME TO {quote(NEW_INDEX)}"
                    )
                    renamed_index = 1
                    self.stdout.write(f"  index: {LEGACY_INDEX} -> {NEW_INDEX}")

            cursor.execute(
                "UPDATE django_migrations SET app = %s WHERE app = %s",
                [NEW_APP, LEGACY_APP],
            )
            updated_migrations = cursor.rowcount

            cursor.execute(
                "UPDATE django_content_type SET app_label = %s WHERE app_label = %s",
                [NEW_APP, LEGACY_APP],
            )
            updated_content_types = cursor.rowcount

        self.stdout.write(
            self.style.SUCCESS(
                f"Renamed {len(legacy_tables)} tables, "
                f"{renamed_index} index, "
                f"{updated_migrations} migration rows, "
                f"{updated_content_types} content types: "
                f"{LEGACY_APP} -> {NEW_APP}."
            )
        )
