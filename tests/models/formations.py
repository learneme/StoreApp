from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Integer, ForeignKey
from moderls import db

class Formatios(db.Model):
    __tablename__ = "formations"

    formation_id: Mapped[int] = mapped_column(primary_key=True)
    formation_name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    description: Mapped[str] = mapped_column(String, nullable=False)
    level: Mapped[str] = mapped_column(String, nullable=False)
    prix: Mapped[int] = mapped_column(Integer)

    # relationship with season
    seasons: Mapped[list["Seasons"]] = relationship("Seasons", back_populates="fomation")


