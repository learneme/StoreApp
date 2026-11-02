from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Integer, ForeignKey
from moderls import db

class Enrolls(db.Model):
    __tablename__ = "enrolls"

    enroll_id: Mapped[int] = mapped_column(primary_key=True)
    

    # season ferign key
    season_id: Mapped[int | None] = mapped_column(ForeignKey("seasons.id"))
    season: Mapped["Seasons"] = relationship("Seasons", back_populates="active_class")

    # student ferign key
    student_id: Mapped[int | None] = mapped_column(ForeignKey("student.id"))
    student: Mapped["Students"] = relationship("Students", back_populates="enrolled")
