from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Integer, ForeignKey
from moderls import db

class Workers(db.Model):
    __tablename__ = "workers"

    worker_id: Mapped[int] = mapped_column(primary_key=True)
    worker_name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    worker_family_name: Mapped[str] = mapped_column(String, nullable=False)
    role: Mapped[str] = mapped_column(String, nullable=False)
    worker_number: Mapped[int] = mapped_column(Integer)

    # relationship with updates
    updates: Mapped[list["Stock_Update"]] = relationship("Stock_Update", back_populates="actor")

    # relationship with sells
    sells: Mapped[list["Sells"]] = relationship("Sells", back_populates="seller")