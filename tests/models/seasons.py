from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Integer, ForeignKey
from moderls import db

class Seasons(db.Model):
    __tablename__ = "seasons"

    season_id: Mapped[int] = mapped_column(primary_key=True)
    season_start_date: Mapped[str] = Column(DateTime(timezone=True))
    season_end_date: Mapped[str] = Column(DateTime(timezone=True))

    # formation ferign key
    formation_id: Mapped[int | None] = mapped_column(ForeignKey("formations.id"))
    formation: Mapped["Formations"] = relationship("Formations", back_populates="seasons")

    # enrollement
    active_class: Mapped[list["Enrolls"]] = relationship("Enrolls", back_populates="season")