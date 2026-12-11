"""Run the shared baseline revisions separately against each service database."""
from pathlib import Path
from alembic import command
from alembic.config import Config
from .storage import service_engine


def upgrade(service, data_dir):
    engine = service_engine(service, Path(data_dir))
    try:
        config = Config()
        config.set_main_option("script_location", str(Path(__file__).resolve().parents[1] / "migrations"))
        config.attributes["service_name"] = service
        with engine.connect() as connection:
            config.attributes["connection"] = connection
            command.upgrade(config, "head")
    finally:
        engine.dispose()
